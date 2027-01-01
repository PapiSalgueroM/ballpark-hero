# DoUKnowBall implementation roadmap

The [December specification index](roadmap/december-index.txt) is primary. Retain every unique [August requirement](MASTER-BUILD-SPEC-2026-08.md), including its nested lists, constraints and edge cases. The [checkpoint](../PRODUCT_STATUS.md) records the active batch and release gates. The [August index](MASTER-PROGRESS.md) preserves previous evidence.

50 work areas cover 35 chapters, 1,447 numbered references and 361 August sections. The 1,436 action rows group reviewed overlaps. A related August section may apply to multiple areas. Carry its distinct criteria through the relevant release tests.

Use chapter 30 within the owner’s order. Start with reports and preservation, then Soccer Career, Club Manager, the shared UI and the remaining games. The index keeps source line numbers. The [worked examples](#december-scenarios) cover the original December brief from line 1870 through the catalog introduction, the register instructions and final coverage checks.

The [August checks](#august-checks) retain earlier details and link reviewed source ranges to their December actions. An area link signals relevance. Only a reviewed range identifies a specific shared check.

Of 361 August sections, 361 have detailed checks for all source text and 0 still need comparison. Of 1132 reviewed ranges, 666 relate to December actions and 466 retain separate checks. Source coverage does not establish that the game passes a check.

**Implementation by action row**

1,213 review · 214 partial · 9 local tests · 0 blocked · 0 verified live · 0 inapplicable

Unchecked entries need review. Local tests cover the cited behavior in a fixture. Partial work still has known gaps. Every grouped ID and check must pass before a shared result can be marked verified live. Historical grades never establish current behavior.

Edit roadmap/areas.txt, roadmap/evidence.json, roadmap/august-links.json and roadmap/december-scenarios.json. Review shared actions in scripts/buildRoadmap.py. Run python3 scripts/buildRoadmap.py to regenerate and add --check to validate.

## Report submission, triage and verification

December [§28][r1] · [§29][r2]

August [19 · Report issue system](MASTER-BUILD-SPEC-2026-08.md#L817) · [122 · Admin console](MASTER-BUILD-SPEC-2026-08.md#L3226) · [123 · Report issue admin workflow](MASTER-BUILD-SPEC-2026-08.md#L3245) · [D133 · Bug priority][r3] · [D142 · Owner admin dashboard, daily view](MASTER-BUILD-SPEC-2026-08.md#L7010) · [D143 · Owner dashboard, game view](MASTER-BUILD-SPEC-2026-08.md#L7025) · [D144 · Owner dashboard, data view](MASTER-BUILD-SPEC-2026-08.md#L7040) · [D145 · Owner dashboard, monetization view](MASTER-BUILD-SPEC-2026-08.md#L7052)

### X116 · Admin feedback

Check — Admin totals reconcile across filters and pages without exposing private submissions.

- [ ] [X116.1](roadmap/december-index.txt#L1774) Select affected game · August [0 L24-27][r4] [4 L194-200][r5] [10 L509-516][r6] [17 L775-776][r7] [19 L819][r8] [19 L840-849][r9] [19 L862][r10] [20 L877-883][r11] [93 L2699-2702][r12] [107 L3005][r13] [160 L3839-3843][r14] [161 L3885-3892][r15] [165 L3967-3972][r16] [B L4297-4303][r17] [B L4326-4329][r18] [D8 L4716-4720][r19] [D17 L4900-4904][r20] [D157 L7208-7214][r21] [D163 L7279-7283][r22] [I L7444-7447][r23] [N L7572-7578][r24] [Q L7685-7689][r25] · [Local tests](../src/test/reportDetails.test.tsx) — The footer can target any listed game or one of five direct game routes. Checked routing through the relay and fallback and exclusion of unrelated career data. In-game buttons retain their own game.
- [ ] [X116.2](roadmap/december-index.txt#L1775) Attach anonymous diagnostics by choice · August [19 L840-849][r9] [19 L862][r10] [160 L3839-3843][r14] [B L4387-4395][r26] · [Local tests](../src/test/reportDetails.test.tsx) — Game and footer forms let players exclude diagnostics and optional game details. Both delivery paths preserve that choice. Check the published form and server relay before release. The Soccer Career vote review can attach both recorded score lines. Names and hypothetical results are excluded. Turning off game details omits the ballot. A local admin queue received the original 50 points while the player previewed 61.5. The opt-out case omitted all automatic game and browser details.
- [ ] [X116.3](roadmap/december-index.txt#L1776) Choose issue type · August [19 L821-836][r27] [19 L860][r28] [107 L3005][r13] [160 L3839-3843][r14] [161 L3885-3892][r15] [D143 L7034-7035][r29] · [Partial](../src/test/reportDetails.test.tsx) — Category prompts ask for steps, expected outcome and relevant details. NFL Connect 4 reports can attach the refused turn and clues. Test report coverage on each game.
- [ ] [X116.4](roadmap/december-index.txt#L1777) Capture reproduction steps · August [19 L838][r30] [19 L862][r10] [D157 L7208-7214][r21] [Q L7685-7689][r25] · [Partial](../src/test/reportSteps.test.tsx) — Players can add steps, expected result and frequency in game and in the footer. Both delivery paths respect removal and category changes. Typed details stay in the message when diagnostics are off. Reviewers can filter and search the steps. [Full report](roadmap/evidence.json#L27)
- [ ] [X116.5](roadmap/december-index.txt#L1778) Filter reopened reports · August [19 L851-855][r31] [122 L3228-3229][r32] [123 L3247-3254][r33] [123 L3256-3260][r34] [123 L3262-3267][r35] [D2 L4580-4582][r36] [D142 L7018][r37] [D163 L7284-7286][r38] · [Local tests](../src/test/adminReportSearch.test.tsx) — Filter all submissions by New York dates. After the reopen migration, isolate earlier reports last reopened in the window, including reclosed cases. Show counts before and after grouping linked duplicates. Older reopening history remains unknown. [Full report](roadmap/evidence.json#L35)
- [ ] [X116.6](roadmap/december-index.txt#L1779) Merge duplicate references · August [122 L3228-3229][r32] [123 L3247-3254][r33] · [Local tests](../src/test/reportDuplicates.test.tsx) — A reviewer can search across games, link a duplicate to an original and follow both directions without losing notes or submissions. Reopening detaches the link and retains its history. Reject stale updates, chains and self-links. Requires the references migration. Admin search supports quoted phrases within a field and distinguishes numeric references such as #1 and #10. Unquoted terms can still match across fields.
- [ ] [X116.7](roadmap/december-index.txt#L1780) Track verification build · August [19 L856-859][r39] [159 L3815-3821][r40] [D1 L4556-4563][r41] [Q L7685-7689][r25] · [Local tests](../src/test/reportReview.test.tsx) — Private reviews require the tested release or commit on upgraded databases. Search finds the recorded build. Removing verification preserves the original review in history. This is a reviewer-entered reference. The site does not infer which release was tested.
- [ ] [X116.8](roadmap/december-index.txt#L1781) Reopen with evidence · August [19 L856-859][r39] [123 L3247-3254][r33] · [Local tests](../supabase/tests/admin_report_review.test.sql) — A reopen adds private evidence, clears verification, preserves the original fix and rejects stale retries. Tested database permissions and UI failure recovery. Needs migration and live checks.

## Save safety, checkpoints and recovery

December [§3][r42] · [§6][r43]

August [26 · Club Manager save setup](MASTER-BUILD-SPEC-2026-08.md#L1042) · [128 · Save system](MASTER-BUILD-SPEC-2026-08.md#L3366) · [129 · Offline / connection resilience](MASTER-BUILD-SPEC-2026-08.md#L3384) · [D2 · Database Design Principles][r44] · [D57 · Save UI](MASTER-BUILD-SPEC-2026-08.md#L5670) · [D58 · Save recovery](MASTER-BUILD-SPEC-2026-08.md#L5692) · [D152 · Never punish refresh][r45]

### D01 · Resume

- [ ] [D01.1][r46] Open the exact save and pending decision · August [1 L67-68][r47] [2 L101-105][r48] [11 L541-542][r49] [153 L3717-3718][r50] [153 L3720-3726][r51] [174 L4149-4157][r52] [178 L4236-4240][r53] [B L4304-4307][r54] [B L4320-4325][r55] [D57 L5681-5684][r56] [D134 L6868-6875][r57] [D134 L6876-6879][r58] [D135 L6890-6895][r59] [D152 L7148-7152][r60] [D156 L7191-7193][r61] · [Partial](../src/test/refereeScreen.test.tsx) — Referee Career reopens the exact pending ruling, including assistance used. Refused writes preserve play. Test the full decision set across the remaining modes and devices.
- [ ] [D01.2](roadmap/december-index.txt#L38) Preview opponent and in-world date · [Partial](../src/test/soccerCareerSlotPreview.test.tsx) — [Shared report](#evidence-d01-2)
- [ ] [D01.3](roadmap/december-index.txt#L39) Choose another slot · August [11 L541-542][r49] [128 L3368-3371][r62] [D57 L5672-5676][r63] [D57 L5685-5688][r64] · [Partial](../src/test/soccerCareerCopies.test.tsx) — [Shared report](#evidence-d01-3)
- [ ] [D01.5][r65] See last session changes · August [2 L101-105][r48] [D57 L5677-5679][r66] · [Partial](../scripts/qa/soccerCareerCopyBrowser.mjs) — [Shared report](#evidence-x003-6)

Shared decisions · D01.4 → D84.4

### D84 · Saves

- [ ] [D01.4](roadmap/december-index.txt#L40) Recover the previous checkpoint / [D84.4][r67] Restore last valid state / [X117.8](roadmap/december-index.txt#L1791) Restore valid backup · August [D58 L5694-5699][r68] [D58 L5701][r69] [D135 L6904-6908][r70] [Q L7671-7675][r71] · [Partial](../src/test/soccerCareerSaveRecovery.test.tsx) — [Shared report](#evidence-d84-2)
- [ ] [D84.1](roadmap/december-index.txt#L617) Name a branch · August [D57 L5681-5684][r56] · [Partial](../src/test/soccerCareerCopies.test.tsx) — [Shared report](#evidence-d01-3)
- [ ] [D84.2](roadmap/december-index.txt#L618) Export supported save · [Partial](../src/test/soccerCareerSaveRecovery.test.tsx) — [Shared report](#evidence-d84-2)
- [ ] [D84.3](roadmap/december-index.txt#L619) Preview import compatibility · August [128 L3377-3380][r72] · [Partial](../src/test/soccerCareerCopies.test.tsx) — [Shared report](#evidence-d84-3)
- [ ] [D84.5](roadmap/december-index.txt#L621) Resolve device conflict · August [125 L3315-3320][r73] [128 L3372-3375][r74] · [Partial](../src/test/soccerCareerAccountSaves.test.tsx) — [Shared report](#evidence-d84-5)
- [ ] [D84.6](roadmap/december-index.txt#L622) Inspect last successful save · August [128 L3368-3371][r62] [166 L3981-3986][r75] [168 L4031-4035][r76] [D1 L4508-4517][r77] [D8 L4707-4715][r78] [D8 L4727-4731][r79] · [Partial](../src/test/soccerCareerAccountSaves.test.tsx) — [Shared report](#evidence-d84-5)

### X003 · Continue

Check — In-world date remains distinct from real save time.

- [ ] [X003.1](roadmap/december-index.txt#L644) Inspect last opponent · August [D57 L5677-5679][r66] · [Partial](../src/test/soccerCareerSlotPreview.test.tsx) — [Shared report](#evidence-d01-2)
- [ ] [X003.2](roadmap/december-index.txt#L645) View pending offers · [Partial](../src/test/soccerCareerSlotPreview.test.tsx) — B389. A created club outside the 2010/11 last 16 showed its status in the hub and cup panel on both browser engines. The 320 px Inter offer retained the lead and actual field after a reload. B388. An Inter offer at 320 pixels showed the inherited 2-3 deficit against Lazio. [Full report](roadmap/evidence.json#L45)
- [ ] [X003.3](roadmap/december-index.txt#L646) See device save time · [Partial](../src/test/soccerCareerAccountSaves.test.tsx) — [Shared report](#evidence-d84-5)
- [ ] [X003.4](roadmap/december-index.txt#L647) Preview save rules · [Partial](../src/test/soccerCareerCopies.test.tsx) — [Shared report](#evidence-d84-3)
- [ ] [X003.5](roadmap/december-index.txt#L648) Rename slot · [Partial](../src/test/soccerCareerCopies.test.tsx) — [Shared report](#evidence-d01-3)
- [ ] [X003.6](roadmap/december-index.txt#L649) Sort by last played · August [13 L646-655][r80] [153 L3720-3726][r51] [D57 L5677-5679][r66] · [Partial](../scripts/qa/soccerCareerCopyBrowser.mjs) — [Shared report](#evidence-x003-6)
- [ ] [X003.7](roadmap/december-index.txt#L650) Favorite an older world · [Partial](../scripts/qa/soccerCareerCopyBrowser.mjs) — [Shared report](#evidence-x003-6)
- [ ] [X003.8](roadmap/december-index.txt#L651) Inspect storage size · [Partial](../src/test/soccerCareerSlotPreview.test.tsx) — Soccer Career reports the UTF-8 size of the saved payload. Browser quota, checkpoints, additional backups and account copies are separate.

### X117 · Save recovery

Check — Failed conversion leaves source bytes untouched.

- [ ] [X117.1](roadmap/december-index.txt#L1784) Preview migration · August [128 L3372-3375][r74] [128 L3377-3380][r72] [B L4414-4418][r81] · [Partial](../src/test/soccerCareerCopies.test.tsx) — [Shared report](#evidence-d84-3)
- [ ] [X117.2](roadmap/december-index.txt#L1785) Compare timestamps and progress · August [D57 L5677-5679][r66] · [Partial](../src/test/soccerCareerAccountSaves.test.tsx) — [Shared report](#evidence-d84-5)
- [ ] [X117.3](roadmap/december-index.txt#L1786) Duplicate before conversion · August [128 L3377-3380][r72] [D57 L5681-5684][r56] · [Partial](../src/test/soccerCareerCopies.test.tsx) — [Shared report](#evidence-d01-3)
- [ ] [X117.4](roadmap/december-index.txt#L1787) Choose device copy · August [125 L3315-3320][r73] [128 L3372-3375][r74] · [Partial](../src/test/soccerCareerAccountSaves.test.tsx) — [Shared report](#evidence-d84-5)
- [ ] [X117.5](roadmap/december-index.txt#L1788) Inspect last checkpoint · [Partial](../src/test/soccerCareerCopies.test.tsx) — [Shared report](#evidence-d84-3)
- [ ] [X117.6](roadmap/december-index.txt#L1789) Test import in sandbox
- [ ] [X117.7](roadmap/december-index.txt#L1790) View missing content · August [D10 L4780][r82]

Shared decisions · X117.8 → D84.4

## Soccer Career entry and identity

December [§7][r83] · [§11][r84] · [§19][r85]

August [48 · Soccer Career 2.0][r86] · [120 · Player likeness / avatar strategy][r87] · [D79 · Era selector](MASTER-BUILD-SPEC-2026-08.md#L6011) · [D118 · User customization (avatar)](MASTER-BUILD-SPEC-2026-08.md#L6632)

### D09 · Origins

- [ ] [D09.1](roadmap/december-index.txt#L92) Start as academy prospect · August [48 L1667-1671][r88] [48 L1673-1675][r89] · [Partial](../src/test/soccerCareerCreationRoll.test.tsx) — B253. scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-calendar checked PSG, Marseille and Lens in both browsers. The live PSG opener resumed before Marseille. B252. scripts/qa/soccerCareerSpanishAcademyBrowser.mjs --french-access tested Rennes, Monaco, Lyon, Nice and Lille in both browsers. [Full report](roadmap/evidence.json#L37)
- [ ] [D09.2](roadmap/december-index.txt#L93) Accept a walk-on trial
- [ ] [D09.3](roadmap/december-index.txt#L94) Play a late bloomer
- [ ] [D09.4](roadmap/december-index.txt#L95) Rebuild after injury
- [ ] [D09.5](roadmap/december-index.txt#L96) Inherit a veteran season
- [ ] [D09.6](roadmap/december-index.txt#L97) Randomize a balanced background

### D10 · Builder

- [ ] [D10.1](roadmap/december-index.txt#L99) Set position and secondary role
- [ ] [D10.2](roadmap/december-index.txt#L100) Adjust body tradeoffs
- [ ] [D10.3](roadmap/december-index.txt#L101) Choose preferred side
- [ ] [D10.4](roadmap/december-index.txt#L102) Preview attribute ceilings
- [ ] [D10.5](roadmap/december-index.txt#L103) Test a sample possession
- [ ] [D10.6](roadmap/december-index.txt#L104) Save multiple builds

### D11 · Identity

- [ ] [D11.1](roadmap/december-index.txt#L106) Record name pronunciation text
- [ ] [D11.2](roadmap/december-index.txt#L107) Pick number preferences
- [ ] [D11.3](roadmap/december-index.txt#L108) Select original celebration
- [ ] [D11.4](roadmap/december-index.txt#L109) Choose equipment colors
- [ ] [D11.5](roadmap/december-index.txt#L110) Set hometown ties
- [ ] [D11.6](roadmap/december-index.txt#L111) Track number changes by club

### X013 · Appearance

Check — Cosmetic edits do not reroll ability.

- [ ] [X013.1](roadmap/december-index.txt#L744) Pick body preset
- [ ] [X013.2](roadmap/december-index.txt#L745) Adjust proportions within sport limits
- [ ] [X013.3](roadmap/december-index.txt#L746) Choose hair · August [3 L121-126][r90] [4 L168-176][r91] [D118 L6634-6639][r92] [P L7627-7632][r93]
- [ ] [X013.4](roadmap/december-index.txt#L747) Set facial hair · August [D118 L6634-6639][r92]
- [ ] [X013.5](roadmap/december-index.txt#L748) Select eyewear
- [ ] [X013.6](roadmap/december-index.txt#L749) Choose accessory side · August [D118 L6640-6644][r94]
- [ ] [X013.7](roadmap/december-index.txt#L750) Rotate preview
- [ ] [X013.8](roadmap/december-index.txt#L751) Restore original look

### X014 · Equipment

Check — Changing teams removes unavailable colors without losing saved choices.

- [ ] [X014.1](roadmap/december-index.txt#L754) Choose boots or shoes · August [D89 L6164-6165][r95]
- [ ] [X014.2](roadmap/december-index.txt#L755) Match team colors
- [ ] [X014.3](roadmap/december-index.txt#L756) Set sleeve length
- [ ] [X014.4](roadmap/december-index.txt#L757) Pick tape style
- [ ] [X014.5](roadmap/december-index.txt#L758) Assign home gear · August [D89 L6164-6165][r95]
- [ ] [X014.6](roadmap/december-index.txt#L759) Set away gear · August [D89 L6164-6165][r95]
- [ ] [X014.7](roadmap/december-index.txt#L760) Preview alternate kit
- [ ] [X014.8](roadmap/december-index.txt#L761) Apply outfit preset

### X015 · Style

Check — Only actions valid for this sport appear.

- [ ] [X015.1](roadmap/december-index.txt#L764) Pick run style
- [ ] [X015.2](roadmap/december-index.txt#L765) Select free-throw routine
- [ ] [X015.3](roadmap/december-index.txt#L766) Choose penalty approach · [Partial](../scripts/qa/soccerOpeningCupBrowser.mjs) — Choose where to aim when selected for the fifth kick in the Community Shield or German Supercup. The saved choice changes conversion odds against the keeper. The same 1–1 match finished 5–3 or 7–8 on penalties in browser tests. A permanent penalty style remains open. [Full report](roadmap/evidence.json#L127)
- [ ] [X015.4](roadmap/december-index.txt#L767) Pick batting stance
- [ ] [X015.5](roadmap/december-index.txt#L768) Choose goal celebration
- [ ] [X015.6](roadmap/december-index.txt#L769) Set walkout gesture
- [ ] [X015.7](roadmap/december-index.txt#L770) Preview entrance
- [ ] [X015.8](roadmap/december-index.txt#L771) Randomize favorites only

### X016 · Build lab

Check — Preview and final build use identical caps.

- [ ] [X016.1](roadmap/december-index.txt#L774) Compare height effects
- [ ] [X016.2](roadmap/december-index.txt#L775) Preview reach
- [ ] [X016.3](roadmap/december-index.txt#L776) Inspect weight tradeoffs
- [ ] [X016.4](roadmap/december-index.txt#L777) Lock a key attribute
- [ ] [X016.5](roadmap/december-index.txt#L778) Spend remaining points automatically
- [ ] [X016.6](roadmap/december-index.txt#L779) Load role template
- [ ] [X016.7](roadmap/december-index.txt#L780) Check unlock thresholds
- [ ] [X016.8](roadmap/december-index.txt#L781) Run mirror matchup

## Ratings, potential and growth

December [§7][r83] · [§8][r96]

August [49 · Player development][r97] · [106 · Sport-specific difficulty][r98] · [D35 · Club Manager player value model][r99] · [D69 · Player profile component][r100] · [D81 · Youth generation][r101]

### D12 · Profile

- [ ] [D12.1][r102] Inspect base skills · August [39 L1424-1425][r103] [D35 L5288-5293][r104] · [Partial](../src/test/soccerCareerCreationRoll.test.tsx) — [Shared report](#evidence-d12-1)
- [ ] [D12.2](roadmap/december-index.txt#L114) Open role-specific overall · August [40 L1452-1453][r105] [D23 L4999-5001][r106] · [Partial](../src/test/soccerCareerCreationRoll.test.tsx) — [Shared report](#evidence-d12-1)
- [ ] [D12.3](roadmap/december-index.txt#L115) Compare percentile by league
- [ ] [D12.4][r107] Trace weekly changes · August [6 L275-279][r108] [39 L1424-1425][r103] [39 L1435-1436][r109] [D23 L4999-5001][r106] [D23 L5006][r110] [D35 L5294][r111] [D35 L5301][r112] · [Partial](../src/test/clubManagerPlayerForm.test.tsx) — B182 keeps a sandbox edit at 1 instead of projecting it to 3 or showing 40. See src/test/clubManagerSandboxRatings.test.ts and scripts/qa/clubManagerSandboxRatings.mjs for 208 edits and browser reloads. B181 labels both OVR values and the game rating on the player card. [Full report](roadmap/evidence.json#L25)
- [ ] [D12.5](roadmap/december-index.txt#L117) Separate current fitness · August [39 L1430][r113]
- [ ] [D12.6](roadmap/december-index.txt#L118) View scouting confidence · August [36 L1377][r114] [37 L1388-1390][r115] [37 L1392-1394][r116] [39 L1424-1425][r103]

### D13 · Behavior

- [ ] [D13.1](roadmap/december-index.txt#L120) Inspect shot selection
- [ ] [D13.2](roadmap/december-index.txt#L121) Change passing risk instructions · August [40 L1457-1458][r117]
- [ ] [D13.3](roadmap/december-index.txt#L122) Review pressing frequency
- [ ] [D13.4](roadmap/december-index.txt#L123) Track weak-side use
- [ ] [D13.5][r118] Compare tendency with success rate
- [ ] [D13.6](roadmap/december-index.txt#L125) Watch role familiarity change

### D14 · Projection

- [ ] [D14.1](roadmap/december-index.txt#L127) See floor and upside ranges · August [37 L1388-1390][r115] [38 L1410-1415][r119] [48 L1667-1671][r88] [48 L1673-1675][r89] [49 L1694-1699][r120] [D80 L6033-6037][r121] [D80 L6043][r122] [D81 L6049-6057][r123] [D92 L6215-6216][r124]
- [ ] [D14.2][r125] Compare two development plans · August [49 L1694-1699][r120] [49 L1700-1702][r126] [57 L1896-1897][r127] [60 L1967-1968][r128] [61 L1992][r129]
- [ ] [D14.3](roadmap/december-index.txt#L129) Review age curve · August [49 L1694-1699][r120] [61 L1992][r129]
- [ ] [D14.4][r130] Track injury setbacks · August [49 L1694-1699][r120] [61 L1992][r129] [D21 L4961-4965][r131] [D85 L6111-6112][r132] [D135 L6896-6900][r133] · [Partial](../src/test/clubManagerPotential.test.tsx) — [Shared report](#evidence-x017-4)
- [ ] [D14.5][r134] See scout disagreements · August [37 L1388-1390][r115] [37 L1392-1394][r116]
- [ ] [D14.6](roadmap/december-index.txt#L132) Request second opinion · August [37 L1392-1394][r116]

### X017 · Attribute ledger

Check — A temporary boost expiring cannot remove earned skill.

- [ ] [X017.1](roadmap/december-index.txt#L784) Open progress to next point
- [ ] [X017.2](roadmap/december-index.txt#L785) Inspect earned source
- [ ] [X017.3](roadmap/december-index.txt#L786) View decay date
- [ ] [X017.4](roadmap/december-index.txt#L787) See ceiling reason · [Partial](../src/test/clubManagerPotential.test.tsx) — [Shared report](#evidence-x017-4)
- [ ] [X017.5](roadmap/december-index.txt#L788) Compare trained and natural ability · [Partial](../src/test/soccerOverallBreakdown.test.tsx) — Soccer Career previews a drill against the current skill queue before natural growth. The same award thresholds and caps apply in training. This does not reconstruct how much of a veteran’s ability came from past training.
- [ ] [X017.6](roadmap/december-index.txt#L789) Trace temporary modifiers · [Partial](../src/test/clubManagerPlayerForm.test.tsx) — Recent grades change match OVR and sale prices. Compare the expired grade, new score, underlying rating and match adjustment. Check other modifiers and sports separately.
- [ ] [X017.7](roadmap/december-index.txt#L790) Preview role conversion
- [ ] [X017.8](roadmap/december-index.txt#L791) Compare to own peak

### X019 · Personality

Check — A quiet athlete can earn leadership through repeated actions.

- [ ] [X019.1](roadmap/december-index.txt#L804) Choose preferred leadership style
- [ ] [X019.2](roadmap/december-index.txt#L805) Declare ambition
- [ ] [X019.3](roadmap/december-index.txt#L806) Set loyalty preference · August [54 L1835-1838][r135]
- [ ] [X019.4](roadmap/december-index.txt#L807) Express willingness to move · August [54 L1839-1841][r136]
- [ ] [X019.5](roadmap/december-index.txt#L808) Choose response tone
- [ ] [X019.6](roadmap/december-index.txt#L809) Build media comfort
- [ ] [X019.7](roadmap/december-index.txt#L810) Develop discipline
- [ ] [X019.8](roadmap/december-index.txt#L811) Review teammate perception · August [54 L1819-1822][r137] [54 L1839-1841][r136]

## Skill trees, traits and training

December [§8][r96] · [§9][r138]

August [28 · Manager XP / skill tree](MASTER-BUILD-SPEC-2026-08.md#L1109) · [42 · Position change / training][r139] · [50 · Interactive training drills][r140]

### D15 · Skill trees

- [ ] [D15.1][r141] Preview prerequisites
- [ ] [D15.2](roadmap/december-index.txt#L135) Queue next node
- [ ] [D15.3][r142] Compare mutually exclusive paths
- [ ] [D15.4](roadmap/december-index.txt#L137) Test a build before committing
- [ ] [D15.5](roadmap/december-index.txt#L138) Refund within stated rules
- [ ] [D15.6][r143] Inspect activation history

### D16 · Traits

- [ ] [D16.1][r144] Earn through qualifying plays
- [ ] [D16.2][r145] Equip a limited active set
- [ ] [D16.3](roadmap/december-index.txt#L143) Review conflicting traits / [X018.4](roadmap/december-index.txt#L797) Inspect incompatibility
- [ ] [D16.4][r146] Inspect cooldown
- [ ] [D16.5][r147] See counters
- [ ] [D16.6][r148] Review why a trait failed

### D17 · Training

- [ ] [D17.1][r149] Split weekly time · August [49 L1681-1685][r150]
- [ ] [D17.2][r151] Choose individual drill · August [49 L1681-1685][r150] [49 L1687-1689][r152] [50 L1708-1713][r153] [50 L1715-1719][r154] [50 L1721-1725][r155] [50 L1727-1730][r156] [50 L1732-1736][r157] [50 L1738-1741][r158] [50 L1743-1748][r159] [B L4349-4355][r160] [D96 L6262-6266][r161] [P L7639-7643][r162] · [Partial](../src/test/usCareerFreePractice.test.tsx) — [Shared report](#evidence-d17-2)
- [ ] [D17.3](roadmap/december-index.txt#L150) Pair with a mentor
- [ ] [D17.4][r163] Switch tactical system
- [ ] [D17.5](roadmap/december-index.txt#L152) Retrain position · August [42 L1499-1506][r164] [42 L1508-1513][r165] [49 L1687-1689][r152] [54 L1833-1833][r166]
- [ ] [D17.6][r167] Schedule lighter return sessions

### X018 · Perks

Check — Switching loadouts cannot bypass cooldowns.

- [ ] [X018.1](roadmap/december-index.txt#L794) Preview next tier
- [ ] [X018.2](roadmap/december-index.txt#L795) Track qualifying attempts
- [ ] [X018.3](roadmap/december-index.txt#L796) Show activation window
- [ ] [X018.5](roadmap/december-index.txt#L798) Test a counter
- [ ] [X018.6](roadmap/december-index.txt#L799) Save alternate loadout
- [ ] [X018.7](roadmap/december-index.txt#L800) Pin a milestone
- [ ] [X018.8](roadmap/december-index.txt#L801) View unused perks

Shared decisions · X018.4 → D16.3

### X020 · Training detail

Check — Repeating a completed drill respects weekly reward limits.

- [ ] [X020.1](roadmap/december-index.txt#L814) Choose drill intensity
- [ ] [X020.2](roadmap/december-index.txt#L815) Watch demonstration
- [ ] [X020.3](roadmap/december-index.txt#L816) Retry practice · [Partial](../src/test/usCareerFreePractice.test.tsx) — [Shared report](#evidence-d17-2)
- [ ] [X020.4](roadmap/december-index.txt#L817) Record personal best
- [ ] [X020.5](roadmap/december-index.txt#L818) Target weaker side
- [ ] [X020.6](roadmap/december-index.txt#L819) Compare coach recommendations
- [ ] [X020.7](roadmap/december-index.txt#L820) Plan rest between sessions · August [49 L1681-1685][r150]
- [ ] [X020.8](roadmap/december-index.txt#L821) Save a weekly routine

## Health, recovery and selection

December [§9][r138] · [§11][r84]

August [49 · Player development][r97] · [50 · Interactive training drills][r140] · [D37 · Player morale system][r168]

### D18 · Health

- [ ] [D18.1](roadmap/december-index.txt#L155) Inspect body-region fatigue
- [ ] [D18.2](roadmap/december-index.txt#L156) Request assessment · August [53 L1800-1800][r169]
- [ ] [D18.3](roadmap/december-index.txt#L157) Choose recovery plan · August [49 L1681-1685][r150]
- [ ] [D18.4](roadmap/december-index.txt#L158) Set minutes limit
- [ ] [D18.5](roadmap/december-index.txt#L159) Review recurrence risk · August [D97 L6293-6296][r170]
- [ ] [D18.6](roadmap/december-index.txt#L160) Delay return without losing the decision

### D19 · Playing time

- [ ] [D19.1](roadmap/december-index.txt#L162) Ask for coach feedback · August [54 L1819-1822][r137] [D37 L5329-5336][r171] [D37 L5340-5346][r172] [D96 L6262-6266][r161]
- [ ] [D19.2](roadmap/december-index.txt#L163) Challenge for a starting spot · August [54 L1830-1831][r173] [59 L1949-1951][r174]
- [ ] [D19.3](roadmap/december-index.txt#L164) Negotiate rotation role · August [54 L1830-1831][r173] [D37 L5329-5336][r171] [D96 L6262-6266][r161]
- [ ] [D19.4](roadmap/december-index.txt#L165) Request a loan · August [D37 L5340-5346][r172]
- [ ] [D19.5](roadmap/december-index.txt#L166) Contest omission privately · August [54 L1830-1831][r173] [59 L1949-1951][r174] [D37 L5340-5346][r172]
- [ ] [D19.6](roadmap/december-index.txt#L167) Track trust by coach · August [54 L1819-1822][r137] [54 L1835-1838][r135] [D37 L5329-5336][r171]

### X021 · Medical detail

Check — No forced start while unavailable.

- [ ] [X021.1](roadmap/december-index.txt#L824) Inspect previous setbacks
- [ ] [X021.2](roadmap/december-index.txt#L825) Review cleared activities
- [ ] [X021.3](roadmap/december-index.txt#L826) Request reduced contact
- [ ] [X021.4](roadmap/december-index.txt#L827) Start rehab milestones
- [ ] [X021.5](roadmap/december-index.txt#L828) Track expected return range
- [ ] [X021.6](roadmap/december-index.txt#L829) Check match readiness
- [ ] [X021.7](roadmap/december-index.txt#L830) Ask for restricted role
- [ ] [X021.8](roadmap/december-index.txt#L831) View post-return workload

## Player goals, agents and offers

December [§11][r84] · [§14][r175] · [§15][r176]

August [48 · Soccer Career 2.0][r86] · [52 · Sponsorships / brand][r177] · [56 · International career][r178] · [D36 · Player contract system][r179]

### D20 · Agent

- [ ] [D20.1](roadmap/december-index.txt#L169) Set preferred destinations
- [ ] [D20.2](roadmap/december-index.txt#L170) Exclude rival clubs
- [ ] [D20.3](roadmap/december-index.txt#L171) Choose salary or minutes priority · August [B L4349-4355][r160] [D37 L5329-5336][r171]
- [ ] [D20.4](roadmap/december-index.txt#L172) Seek competing bids · August [D96 L6267-6269][r180]
- [ ] [D20.5](roadmap/december-index.txt#L173) Change representative
- [ ] [D20.6](roadmap/december-index.txt#L174) Review commission · August [D36 L5318][r181]

### X022 · Career goals

Check — A substituted athlete cannot be blamed for later events outside their control.

- [ ] [X022.1](roadmap/december-index.txt#L834) Set single-match target
- [ ] [X022.2](roadmap/december-index.txt#L835) Choose monthly focus
- [ ] [X022.3](roadmap/december-index.txt#L836) Set record chase
- [ ] [X022.4](roadmap/december-index.txt#L837) Replace impossible objective
- [ ] [X022.5](roadmap/december-index.txt#L838) Request coach review
- [ ] [X022.6](roadmap/december-index.txt#L839) Pin award criterion · [Local tests](../src/test/soccerBallotTarget.test.tsx) — Soccer Career lets a player pin the last recorded podium score, or the winning score after a top-three finish. Beating it by at least half a point earns one position-specific training point. A Standard voting bonus cannot earn training. All 720 saved ballots yielded the right benchmark. In 24 pairs of seasons, enabling a target preserved the recorded vote and random draws. Pin, reload and clear worked at 320, 360 and 1,366 pixels.
- [ ] [X022.7](roadmap/december-index.txt#L840) View progress after substitution
- [ ] [X022.8](roadmap/december-index.txt#L841) Inspect failure explanation · [Partial](../src/test/soccerBallotTarget.test.tsx) — The season review and career records show the shortfall or why a target was interrupted. Coverage includes injuries, suspensions, conviction, zero games, a short rating sample and a missing ballot. Match goals and substitution-specific credit remain open.

### X023 · Agent negotiation

Check — The decision sheet shows guaranteed and conditional totals separately.

- [ ] [X023.1](roadmap/december-index.txt#L844) Set minimum role · August [35 L1342-1346][r182] [144 L3622-3625][r183] [D36 L5315][r184]
- [ ] [X023.2](roadmap/december-index.txt#L845) Prioritize family location · August [144 L3622-3625][r183]
- [ ] [X023.3](roadmap/december-index.txt#L846) Ask for exit clause · August [D36 L5316-5317][r185]
- [ ] [X023.4](roadmap/december-index.txt#L847) Check offer tax assumptions in game · August [144 L3622-3625][r183]
- [ ] [X023.5](roadmap/december-index.txt#L848) Compare bonus likelihood · August [35 L1347-1352][r186] [144 L3622-3625][r183] [D36 L5310-5314][r187]
- [ ] [X023.6](roadmap/december-index.txt#L849) Seek shorter term · August [35 L1342-1346][r182]
- [ ] [X023.7](roadmap/december-index.txt#L850) Request response extension · August [D33 L5259-5264][r188]
- [ ] [X023.8](roadmap/december-index.txt#L851) Reject all offers

## International careers and call-ups

December [§19][r85]

August [56 · International career][r178] · [114 · World Cup / event-specific games][r189]

### D21 · National team

- [ ] [D21.1](roadmap/december-index.txt#L176) Check eligibility · August [56 L1864-1865][r190] · [Partial](../src/test/soccerTournamentRoutes.test.tsx) — B371. New national appointments use the transfer market's recorded or derived country for generated club players. The comparison in scripts/qa/clubManagerNationalMarketAudit.mjs kept 118 saved XIs and 62 squads across three summers. [Full report](roadmap/evidence.json#L142)
- [ ] [D21.2](roadmap/december-index.txt#L177) Track selection bubble · August [56 L1868][r191] · [Partial](../src/components/soccer-career/TournamentRoutes.tsx) — B366. After the forecast, the provisional and final squads compare actual saved ranks. A 2032 European final resumed with the same England selection. A squad preview compares projected selection scores with the possible cutoff range in the player’s position group. [Full report](roadmap/evidence.json#L143)
- [ ] [D21.3](roadmap/december-index.txt#L178) Accept a call-up · August [56 L1866][r192] [B L4356-4363][r193] [D85 L6115][r194] · [Partial](../src/test/soccerSeniorAvailability.test.tsx) — B326. Before a first senior selection, accept if picked or choose club only for a season. In 60 paired seasons the default and undo paths matched the previous state. Deferral gave zero caps and expired even after severe injury. Eight 38-game league seasons included 28 decision reloads. [Full report](roadmap/evidence.json#L165)
- [ ] [D21.4](roadmap/december-index.txt#L179) Manage club conflict · August [D85 L6115][r194] · [Partial](../src/test/soccerSeniorAvailability.test.tsx) — B327. The 2026 Premier League match book compares the two confirmed international breaks with the player’s league schedule. Answers lock on matchday six. In 20 careers with 760 games, an early or later response matched, including reloads. All 156 group dates match both UEFA lists. B328. [Full report](roadmap/evidence.json#L166)
- [ ] [D21.5](roadmap/december-index.txt#L180) Review tournament squad · August [56 L1866][r192] [56 L1867][r195] · [Partial](../src/test/soccerTournamentRoutes.test.tsx) — [Shared report](#evidence-d21-5)
- [ ] [D21.6](roadmap/december-index.txt#L181) Retire from international play · August [56 L1870][r196] · [Partial](../scripts/simInternational.mjs) — B365. Answering a comeback call can make you available again without adding seven appearances. Only capped players can ask for the armband. Both browsers reopened the choice and the resulting save. All 54 retired players who declined returns and nationality changes earned zero new caps. [Full report](roadmap/evidence.json#L23)

### X033 · International

Check — Call-up overlap never creates two appearances at the same time.

- [ ] [X033.1](roadmap/december-index.txt#L944) Choose eligible association · [Partial](../src/test/soccerAssociation.test.ts) — [Shared report](#evidence-x033-1)
- [ ] [X033.2](roadmap/december-index.txt#L945) Inspect commitment implications · [Partial](../src/test/soccerAssociation.test.ts) — [Shared report](#evidence-x033-1)
- [ ] [X033.3](roadmap/december-index.txt#L946) Watch provisional squad · August [56 L1868][r191] · [Partial](../scripts/qa/soccerProvisionalDevices.mjs) — B366. Season review shows the saved provisional XI, the player's position rank and the rounded cutoff before the final squad. Across 348 selections there were six late additions and six omissions. Both reversals survived two mobile browsers. scripts/simNationalPools.mjs covers all 533 historical pools. Check the public game and wider selection rules.
- [ ] [X033.4](roadmap/december-index.txt#L947) Select injury replacement · [Partial](../src/test/clubManagerNationalCover.test.tsx) — B367. A national manager can replace injured starters and reserves without dropping the other call-ups or the saved formation. Keepers replace keepers. Recheck availability and the original squad before saving. The engine kept the saved XI in 71 cases across nine clubs. scripts/qa/clubManagerNationalCover.mjs checks 2028 and 2030 in both mobile and desktop layouts. Historical national jobs, broader eligibility and public verification remain open.
- [ ] [X033.5](roadmap/december-index.txt#L948) Manage travel fatigue · [Partial](../scripts/simCmInternationals.mjs) — B327. Across 12 Club Manager squads, a long trip cost starters 10.03 more fitness on average. None of 518 rests were overridden with available cover. All 501 manual recalls and 501 returns worked. See src/test/clubManagerKeeperCover.test.ts for a late injury and eleven available players. B328. [Full report](roadmap/evidence.json#L167)
- [ ] [X033.6](roadmap/december-index.txt#L949) Call dual-national prospect · [Partial](../src/test/clubManagerNationalProspects.test.tsx) — B370. The editor shows missing keepers and outfield players, whether an XI can be saved and when a prospect can fill a place. Ten reload checks passed with scripts/qa/clubManagerNationalDepth.mjs. B369. Normalizing five country labels restored eligible players. [Full report](roadmap/evidence.json#L21)
- [ ] [X033.7](roadmap/december-index.txt#L950) Track qualification · August [56 L1867][r195] · [Partial](../src/test/soccerTournamentRoutes.test.tsx) — [Shared report](#evidence-d21-5)
- [ ] [X033.8](roadmap/december-index.txt#L951) Review separate national records · August [56 L1864-1865][r190] [56 L1869][r197] [56 L1870][r196] [D90 L6175-6182][r198] · [Partial](../src/components/soccer-career/InternationalPanel.tsx) — B365. scripts/qa/soccerNationalRecords.mjs matched all 6,126 appearances and all goals and assists with season rows across 50 careers and 902 reads. Four stories no longer grant unplayed games. Tournament history retains appearances, goals, available assists and individual honors for each edition. Check all national records and the retirement summary across long careers and transfers.

## Awards, record books and retirement

December [§11][r84] · [§19][r85]

August [48 · Soccer Career 2.0][r86] · [137 · DoUKnowBall Hall of Fame][r199] · [D84 · Career retirement](MASTER-BUILD-SPEC-2026-08.md#L6086) · [D90 · Player career legacy](MASTER-BUILD-SPEC-2026-08.md#L6173)

### D22 · Legacy

- [ ] [D22.1][r200] Compare award races · August [53 L1801-1802][r201] [D41 L5422-5424][r202] [D98 L6312-6314][r203] · [Partial](../src/test/internationalPanelTruth.test.tsx) — [Shared report](#evidence-d22-1)
- [ ] [D22.2][r204] Inspect voting rationale · August [55 L1857-1858][r205] · [Partial](../scripts/qa/soccerBallotRanking.mjs) — [Shared report](#evidence-d22-2)
- [ ] [D22.3](roadmap/december-index.txt#L185) Track records within reach
- [ ] [D22.4](roadmap/december-index.txt#L186) Save career highlights · August [B L4356-4363][r193] [D90 L6183-6187][r206] [D97 L6293-6296][r170]
- [ ] [D22.5](roadmap/december-index.txt#L187) Retire into coaching · [Partial](../src/test/usCareerReports1569.test.tsx) — After a completed season, MLB players can retire from the hub, an extension offer or free agency. Cancelling preserves the offer. Confirming records the last year, keeps the season and opens coaching after reload. Check more sports and the subsequent coaching career separately.
- [ ] [D22.6](roadmap/december-index.txt#L188) Face a former teammate

### D44 · History

- [ ] [D44.1](roadmap/december-index.txt#L337) Review winners across leagues · [Partial](../src/test/soccerLeagueChampions.test.tsx) — Real top-flight champions in five countries from 1990-91 to 2025-26. Career and Manager cut off at the last finished season and keep real title counts separate from the player’s results. Linked references and exceptions are in docs/audits/league-winners.md. [Full report](roadmap/evidence.json#L160)
- [ ] [D44.2](roadmap/december-index.txt#L338) Trace a draft class · August [58 L1912-1918][r207]
- [ ] [D44.3](roadmap/december-index.txt#L339) Open trade transaction tree
- [ ] [D44.4](roadmap/december-index.txt#L340) Compare franchise eras · August [6 L295-301][r208] [6 L302-308][r209] · [Partial](../src/lib/clubManagerClubEditions.ts) — The historical Club Manager picker can compare opening squads, ratings, ages, league substitution rules and European entry. The 802 original ordered comparisons across 111 clubs and 164 additional pairs involving the historical German second division are checked by scripts/qa/clubManagerClubEditionData.mjs. [Full report](roadmap/evidence.json#L161)
- [ ] [D44.5](roadmap/december-index.txt#L341) Inspect retired numbers · August [60 L1972-1973][r210]
- [ ] [D44.6](roadmap/december-index.txt#L342) Find previous head-to-head games · [Partial](../src/test/soccerCareerLeagueMeetings.test.tsx) — Previous league games in Soccer Career use recorded fixtures through the viewed matchday. Check transfers, unused substitutes, goal times, earlier cutoffs and long saves. [Full report](roadmap/evidence.json#L162)

### D46 · Offseason

- [ ] [D46.1][r211] Review awards before rollover · August [60 L1972-1973][r210] [D99 L6332-6333][r212] · [Partial](../src/test/clubManagerWorldCoach.test.tsx) — Review the world coaching honour, standings and points before rollover. Check the personal XP award, saved standings and archive after the summer. The 2019-20 Champions League scorer award is checked before and after summer in scripts/qa/soccerLisbonCampaigns.mjs. Other sports and complete appointment histories remain.
- [ ] [D46.2](roadmap/december-index.txt#L352) Vote on eligible rules
- [ ] [D46.3](roadmap/december-index.txt#L353) Inspect retirements · August [60 L1972-1973][r210] [D21 L4966-4967][r213] [D84 L6088-6094][r214] [D135 L6896-6900][r133] · [Partial](../src/test/clubManagerVeteran.test.tsx) — Club Manager distinguishes retirement, contract expiry and departures from the simulated leagues. Search keeps older retirement names without inventing dates. A paid agreement can delay retirement at the same club for one summer. Check AI, other sports, health decisions and complete season records.
- [ ] [D46.4](roadmap/december-index.txt#L354) Follow coaching vacancies
- [ ] [D46.5](roadmap/december-index.txt#L355) Review expiring deals / [X030.1](roadmap/december-index.txt#L914) Track expiring deals · August [D35 L5288-5293][r104] [D135 L6896-6900][r133] · [Partial](../src/lib/clubManagerReportAge.test.ts) — At the end of the season, review each expiring contract. A 2010 Barcelona simulation kept Messi after renewal. His unrenewed contract led to free agency at age 23. Check other sports and negotiation paths. [Full report](roadmap/evidence.json#L137)
- [ ] [D46.6](roadmap/december-index.txt#L356) Confirm next-season entry · August [D135 L6890-6895][r59] [D156 L7191-7193][r61] · [Partial](../scripts/qa/clubManagerWarningRecovery.mjs) — The three 2020 Nîmes managers who survived the first warning in the selection and training trials stayed at the club, renewed a deal and reopened the first match of 2021-22. The board meter follows the recorded grade, objectives and difficulty. Check more eras, other modes and publication. [Full report](roadmap/evidence.json#L138)

### X024 · Retirement

Check — The player can retire injured without blocking the world.

- [ ] [X024.1](roadmap/december-index.txt#L854) Announce final year · August [D84 L6088-6094][r214]
- [ ] [X024.2](roadmap/december-index.txt#L855) Keep decision private
- [ ] [X024.3](roadmap/december-index.txt#L856) Plan farewell appearance
- [ ] [X024.4](roadmap/december-index.txt#L857) Review milestone reel · August [D84 L6096-6100][r215]
- [ ] [X024.5](roadmap/december-index.txt#L858) Select testimonial opponent
- [ ] [X024.6](roadmap/december-index.txt#L859) Preserve number history
- [ ] [X024.7](roadmap/december-index.txt#L860) Nominate successor
- [ ] [X024.8](roadmap/december-index.txt#L861) Export career summary · August [D84 L6096-6100][r215] [D90 L6175-6182][r198] [D90 L6183-6187][r206]

### X034 · Awards and records

Check — Changing controlled league alone does not change the winner.

- [ ] [X034.1](roadmap/december-index.txt#L954) Inspect shortlist · [Partial](../scripts/qa/soccerBallotRanking.mjs) — [Shared report](#evidence-d22-2)
- [ ] [X034.2](roadmap/december-index.txt#L955) Check qualifying dates · [Partial](../src/test/soccerCareerMatchPreparation.test.ts) — The Soccer Career vote shows the season, dates of league play and player appearances where the saved match book agrees. It includes the 2025 Club World Cup on the 2024 ballot and explains the simulated 2020 vote. Confirm the other tournament cutoffs and older seasons without dated matches.
- [ ] [X034.3](roadmap/december-index.txt#L956) Compare league strength · [Partial](../src/test/soccerCareerHistoricalPremier.test.tsx) — In a saved played league, compare each club’s goals for and against using the same neutral-ground rates as the original match model. The ballot never reapplies those estimates as a bonus. Tests compare the Arsenal ratings with the other 19 clubs in 2005, 2015, 2019 and 2025. Cross-league strength and incomplete schedules remain open.
- [ ] [X034.4](roadmap/december-index.txt#L957) Review keeper candidates · [Partial](../scripts/qa/soccerBallotRanking.mjs) — [Shared report](#evidence-x034-4)
- [ ] [X034.5](roadmap/december-index.txt#L958) See teammate vote split · [Partial](../scripts/qa/soccerBallotRanking.mjs) — [Shared report](#evidence-x034-4)
- [ ] [X034.6](roadmap/december-index.txt#L959) Inspect award history · August [D84 L6096-6100][r215] [D90 L6175-6182][r198] [I L7449-7454][r216] · [Partial](../src/test/soccerBallonHistory.test.tsx) — The Soccer Career Trophy Cabinet preserves completed votes for winners, other finalists and missed shortlists. Old results stay intact without inventing missing nominees. Tests include 31 seasons and both save formats. In 96 careers all 1,825 ballots and ten finalists per ballot matched after a compact save and reload. [Full report](roadmap/evidence.json#L40)
- [ ] [X034.7](roadmap/december-index.txt#L960) Track golden boot ties · August [56 L1867][r195] · [Partial](../src/test/internationalPanelTruth.test.tsx) — [Shared report](#evidence-d22-1)
- [ ] [X034.8](roadmap/december-index.txt#L961) Review club world tournament scorers · [Partial](../docs/CLUB-WORLD-CUP.md) — The 2025 Club World Cup saves match-by-match scoring in new historical Club Manager worlds. Use the saved roster before the dated visitor pool. The player career validates the club score against goals and assists. A 32-tournament comparison counted every goal, including extra time and excluding shootouts. Add full-field credits for Soccer Career, check later editions and verify on a published build.

## Live match decisions and feedback

December [§10][r217] · [§19][r85] · [§26][r218]

August [43 · Match center](MASTER-BUILD-SPEC-2026-08.md#L1517) · [44 · Live match presentation](MASTER-BUILD-SPEC-2026-08.md#L1551) · [45 · Event timeline](MASTER-BUILD-SPEC-2026-08.md#L1577) · [82 · Interactive sports arcade engine][r219] · [D23 · Match Simulation Model][r220] · [D24 · Event Probability Model][r221] · [D25 · Match Presentation Engine](MASTER-BUILD-SPEC-2026-08.md#L5043) · [D26 · Match Event Types](MASTER-BUILD-SPEC-2026-08.md#L5060) · [D27 · Soccer Match Animation V1](MASTER-BUILD-SPEC-2026-08.md#L5144) · [D28 · Soccer Match Animation V2](MASTER-BUILD-SPEC-2026-08.md#L5165) · [D29 · Soccer Match Animation V3](MASTER-BUILD-SPEC-2026-08.md#L5179) · [D67 · Match center mobile][r222]

### D39 · Pregame

- [ ] [D39.1](roadmap/december-index.txt#L302) Preview rival history · August [55 L1847-1850][r223] [55 L1852-1856][r224] [57 L1891-1892][r225] [57 L1899-1904][r226]
- [ ] [D39.2](roadmap/december-index.txt#L303) Check weather · August [D23 L5007-5009][r227]
- [ ] [D39.3](roadmap/december-index.txt#L304) Compare projected starters
- [ ] [D39.4](roadmap/december-index.txt#L305) Highlight key duel
- [ ] [D39.5](roadmap/december-index.txt#L306) Choose risk appetite · [Partial](../scripts/qa/clubManagerSummerCupAudit.mjs) — Choose a matched or top-seeded preseason field with different prize risks, then choose tactics before each neutral match. Switching from defensive to attacking changed the semifinal winner in 198 of 720 paired draws. The other semifinal stayed identical. Other sports and full-season risk decisions need separate review. [Full report](roadmap/evidence.json#L151)
- [ ] [D39.6](roadmap/december-index.txt#L307) Select simulation speed · August [43 L1519-1526][r228] · [Partial](../src/test/soccerCareerLiveMatch.test.tsx) — In Soccer Career, play 90 minutes in the top two divisions of England, Spain, Italy, Germany or France from 2026 in supported worlds. Change speed, pause, jump, reload after a decision and confirm the result. Cups have a separate replay of recorded moments. [Full report](roadmap/evidence.json#L12)

### D40 · Live play

- [ ] [D40.1][r229] Pause on any event · August [43 L1528-1531][r230] [D26 L5062-5082][r231] [D26 L5084-5096][r232] [D26 L5098-5113][r233] [D26 L5115-5126][r234] [D26 L5128-5138][r235] · [Partial](../src/test/soccerEventSteps.test.tsx) — [Shared report](#evidence-d40-1)
- [ ] [D40.2][r236] Queue substitutions · August [41 L1476-1479][r237] [41 L1481-1485][r238] [43 L1528-1531][r230] [D67 L5844-5850][r239] · [Partial](../src/test/clubManagerPendingSub.test.tsx) — B310. Club Manager holds the clock for a double sub. At 68 with a one-goal lead, an unavailable player stopped confirmation at each speed. Repairing the draft used one stoppage. Checked reload, match report and a closed window. See scripts/qa/clubManagerDoubleSub.mjs --lead. [Full report](roadmap/evidence.json#L14)
- [ ] [D40.3](roadmap/december-index.txt#L311) Adjust tempo · August [3 L134-140][r240] [43 L1528-1531][r230] [D23 L5002-5005][r241] [D24 L5029-5036][r242] [D158 L7227-7233][r243] [P L7639-7643][r162]
- [ ] [D40.4](roadmap/december-index.txt#L312) Change shape · August [43 L1528-1531][r230] [D23 L5002-5005][r241]
- [ ] [D40.5][r244] Inspect live stats · August [43 L1533-1547][r245] [D23 L5011-5016][r246] [D23 L5017-5021][r247] [D25 L5045-5056][r248] [D67 L5844-5850][r239] · [Partial](../src/test/soccerLiveRating.test.tsx) — B421. A Serie A career follows four dated FIGC caution schedules from 2005. A dismissal stops personal credit. Single cautions, double bookings and a final-day ban have distinct consequences. See docs/SERIE-A-DISCIPLINE.md and src/test/soccerCareerItalianDiscipline.test.ts. B420. [Full report](roadmap/evidence.json#L15)
- [ ] [D40.6](roadmap/december-index.txt#L314) Jump to next key moment · August [44 L1573][r249] [D67 L5844-5850][r239] · [Partial](../src/test/soccerEventSteps.test.tsx) — [Shared report](#evidence-d40-1)

### D41 · Clutch moments

- [ ] [D41.1](roadmap/december-index.txt#L316) Choose a penalty taker · [Partial](../src/test/clubManagerLivePenaltyCalls.test.tsx) — B387. Two simulated 2010 Coppa Italia quarterfinals refused early kick calls. The tied replay opened the taker list after 120 and restored the shootout after a save. See scripts/qa/clubManagerItalianLive.mjs. [Full report](roadmap/evidence.json#L9)
- [ ] [D41.2](roadmap/december-index.txt#L317) Call timeout
- [ ] [D41.3](roadmap/december-index.txt#L318) Challenge a decision where legal
- [ ] [D41.4](roadmap/december-index.txt#L319) Pull a goalie
- [ ] [D41.5](roadmap/december-index.txt#L320) Go for two
- [ ] [D41.6](roadmap/december-index.txt#L321) Take a last shot

### D42 · Recap

- [ ] [D42.1][r250] Replay event sequence · August [43 L1519-1526][r228] [44 L1559-1571][r251] [45 L1579-1588][r252] [D22 L4982-4988][r253] [D23 L5017-5021][r247] [D25 L5045-5056][r248] [D26 L5062-5082][r231] [D26 L5084-5096][r232] [D26 L5098-5113][r233] [D26 L5115-5126][r234] [D26 L5128-5138][r235] [D41 L5411-5416][r254] · [Partial](../src/test/refereeCareer.test.ts) — [Shared report](#evidence-d42-1)
- [ ] [D42.2](roadmap/december-index.txt#L324) Compare expected and actual outcomes · August [D23 L5023][r255] · [Partial](../src/test/refereeCareer.test.ts) — [Shared report](#evidence-d42-1)
- [ ] [D42.3][r256] Open scoring breakdown · August [D23 L5011-5016][r246] · [Partial](../scripts/qa/liveLeagueBrowser.mjs) — B421. Off-field time, served bans, personal card totals and the archived league must agree. A malformed transfer receipt cannot charge an old ban twice on return. Seven moves and 386 save reads cover played and automatic seasons. See scripts/qa/soccerCareerInternationalBans.mjs. B420. [Full report](roadmap/evidence.json#L13)
- [ ] [D42.4](roadmap/december-index.txt#L326) Inspect substitutions · August [45 L1579-1588][r252] [D23 L5017-5021][r247] · [Partial](../src/test/soccerCareerPokalPlayer.test.tsx) — B421. League selection now explains a suspension from another country, a cup appearance between bookings and service, and when the coach can pick you again. See src/test/soccerCareerItalianBookings.test.tsx. B420. The player sees when they came off and why. A red ends the appearance without inventing a substitution. [Full report](roadmap/evidence.json#L95)
- [ ] [D42.5](roadmap/december-index.txt#L327) Read coach notes · August [D41 L5422-5424][r202] · [Partial](../scripts/qa/soccerCareerCupCoach.mjs) — B346. Soccer Career cup notes use the recorded leg, on-pitch decisions and minutes. A saved chance can be replayed from the review. Checked 30 Spanish semifinal legs, 632 Italian legs, interrupted ties, German substitutions and 12 phone jumps. Team-only records get no player grade. In-match dismissal data, other match types, manager coverage and published checks are open.
- [ ] [D42.6][r257] Bookmark turning points · [Partial](../scripts/qa/soccerCareerCupBookmarks.mjs) — B419. The 2022 Monaco vs PSV four-step replay and slot 2 bookmark stay intact while the eight qualifying kicks play separately. Confirmed separate shootouts for Lille in 2024, slot changes and incomplete campaigns. See src/test/soccerCareerQualifyingShootout.test.tsx. B381. [Full report](roadmap/evidence.json#L97)

### X009 · Match presentation

Check — Changing presentation consumes no gameplay randomness.

- [ ] [X009.1](roadmap/december-index.txt#L704) Choose home commentary
- [ ] [X009.2](roadmap/december-index.txt#L705) Choose neutral text
- [ ] [X009.3](roadmap/december-index.txt#L706) Hide live odds
- [ ] [X009.4](roadmap/december-index.txt#L707) Minimize score ticker
- [ ] [X009.5](roadmap/december-index.txt#L708) Expand substitutions
- [ ] [X009.6](roadmap/december-index.txt#L709) Toggle event icons
- [ ] [X009.7](roadmap/december-index.txt#L710) Change clock format · August [45 L1590-1594][r258]
- [ ] [X009.8](roadmap/december-index.txt#L711) Skip walkout

## Club Manager appointments, objectives and job security

December [§12][r259] · [§16][r260] · [§19][r85]

August [25 · Club Manager 2.0 flagship pillars](MASTER-BUILD-SPEC-2026-08.md#L1012) · [27 · Club Manager manager attributes](MASTER-BUILD-SPEC-2026-08.md#L1085) · [30 · Club Manager board objectives](MASTER-BUILD-SPEC-2026-08.md#L1175) · [31 · Fan / board / player sentiment][r261] · [D30 · Club Manager Home Screen](MASTER-BUILD-SPEC-2026-08.md#L5193) · [D39 · Board model](MASTER-BUILD-SPEC-2026-08.md#L5371) · [D40 · Sacking system](MASTER-BUILD-SPEC-2026-08.md#L5391) · [D83 · Manager market](MASTER-BUILD-SPEC-2026-08.md#L6073)

### D03 · New world

- [ ] [D03.1](roadmap/december-index.txt#L50) Pick era and rules edition · August [6 L326-333][r262] [6 L334-337][r263] [26 L1044-1045][r264] [117 L3140-3145][r265] [117 L3146-3149][r266] [117 L3151][r267] [155 L3758-3763][r268] [D1 L4489-4493][r269] [D20 L4947-4950][r270] [D20 L4952-4955][r271] [D74 L5948][r272] [D76 L5973][r273] [D79 L6013-6022][r274] [D79 L6024-6027][r275] [D136 L6914-6918][r276] [D136 L6920-6927][r277] · [Partial](../src/test/clubManagerArrivalSummers.test.ts) — B423. The 2018 Italian summer introduces nine clubs and a conditional reserve entry. The 2017 and 2018 careers agree through 24 reloads except for the new rules marker. Five promotions restore Serie B to 20 clubs. See scripts/qa/clubManagerSerieC2018.mjs. B422. [Full report](roadmap/evidence.json#L93)
- [ ] [D03.2](roadmap/december-index.txt#L51) Choose club or accept a job offer · August [26 L1046][r278] [26 L1060][r279] [56 L1872-1873][r280] · [Partial](../src/test/clubManagerWorldEditorPage.test.tsx) — B407. Twenty midseason appointments in four eras and two 16-season runs retained the new academy rule. Both earlier 16-season formats kept their results. B406. Squad mix recommends a more varied age profile. All 18 budget and era comparisons reloaded within both caps. [Full report](roadmap/evidence.json#L99)
- [ ] [D03.3](roadmap/december-index.txt#L52) Preview difficulty and board demands · August [26 L1052-1053][r281] [26 L1054-1055][r282] [26 L1056-1058][r283] [30 L1194-1198][r284] [D151 L7134-7142][r285]
- [ ] [D03.4](roadmap/december-index.txt#L53) Select simulated leagues · August [D21 L4973-4976][r286]
- [ ] [D03.5](roadmap/december-index.txt#L54) Name the save · August [D57 L5672-5676][r63]
- [ ] [D03.6](roadmap/december-index.txt#L55) Copy the world seed · August [D22 L4982-4988][r253]

### D27 · Board

- [ ] [D27.1](roadmap/december-index.txt#L218) Negotiate season objectives · August [3 L121-126][r90] [28 L1111-1116][r287] [30 L1177-1182][r288] [30 L1183-1185][r289] [30 L1186-1192][r290] [30 L1194-1198][r284] [30 L1200-1203][r291] [30 L1204-1206][r292] [59 L1945-1946][r293] [78 L2371-2378][r294] [B L4331-4338][r295] [D1 L4518-4522][r296] [D30 L5201-5206][r297] [D39 L5376-5380][r298] [P L7633-7638][r299]
- [ ] [D27.2](roadmap/december-index.txt#L219) Explain a missed goal · August [30 L1200-1203][r291] [30 L1204-1206][r292] [79 L2396-2400][r300] [125 L3326-3330][r301] [166 L3987-3992][r302] [D39 L5376-5380][r298] [D40 L5393-5399][r303] [D148 L7094-7102][r304] · [Partial](../src/test/clubManagerCupReply.test.tsx) — B331. A missed domestic cup target allows one reply before the next league match. Score, opponent and grade must agree. In ten continuations across five eras the promise settled once, kept the failed grade and cleared by next season. Original saves need no default. Other missed objectives and published checks remain open.
- [ ] [D27.3](roadmap/december-index.txt#L220) Request extra funding · August [D39 L5373-5375][r305] [D39 L5382-5383][r306] [D158 L7227-7233][r243] · [Local tests](../src/test/clubManagerFunding.test.tsx) — One board request per club each season. Confidence, table and spending room affect approval. Checked a blocked signing, refusal and rollover. Preview, cancel, commit and reload passed at 360 and 1366 pixels.
- [ ] [D27.4](roadmap/december-index.txt#L221) Review job security · August [31 L1212-1217][r307] [31 L1219-1227][r308] [79 L2396-2400][r300] [143 L3611-3616][r309] [D30 L5195-5200][r310] [D32 L5243-5248][r311] [D39 L5384-5387][r312] [D40 L5393-5399][r303] [D40 L5401-5405][r313] [D41 L5417-5421][r314] · [Partial](../scripts/qa/clubManagerHistoricBoard.mjs) — B417. The new linked Italian career in scripts/qa/clubManagerLegaPro.mjs crossed 16 seasons with five required job changes, 49 reloads and 178 rejected copies. Dismissals were off. B408. All 12 promoted clubs retained points and players on a midseason move, with 48 reloads. [Full report](roadmap/evidence.json#L2)
- [ ] [D27.5](roadmap/december-index.txt#L222) Interview elsewhere · August [D83 L6075-6077][r315]
- [ ] [D27.6](roadmap/december-index.txt#L223) Continue after dismissal · August [D39 L5384-5387][r312] · [Partial](../scripts/qa/clubManagerEraContinuity.mjs) — B354. scripts/qa/clubManagerPromotedBoard.mjs followed three board dismissals after promotion. All three managers accepted another club and played on after reloading, with normal dismissal rules still active. B353. Thirty board careers matched the batch 289 results. All 22 dismissed managers took new jobs. [Full report](roadmap/evidence.json#L3)

## Finances, sponsors and ownership

December [§12][r259] · [§15][r176]

August [32 · Finance system][r316] · [33 · Ticketing / concessions / sponsors](MASTER-BUILD-SPEC-2026-08.md#L1269) · [34 · Facilities](MASTER-BUILD-SPEC-2026-08.md#L1291) · [36 · Financial advisor](MASTER-BUILD-SPEC-2026-08.md#L1362) · [149 · New game idea: Owner Mode](MASTER-BUILD-SPEC-2026-08.md#L3670) · [D38 · Fan model](MASTER-BUILD-SPEC-2026-08.md#L5350)

### D28 · Owner

- [ ] [D28.1](roadmap/december-index.txt#L225) Set ticket tiers · August [33 L1271-1274][r317] [D38 L5352-5357][r318] [D158 L7227-7233][r243]
- [ ] [D28.2](roadmap/december-index.txt#L226) Expand venue capacity · August [34 L1293-1298][r319] [34 L1305-1310][r320] [149 L3672-3676][r321] · [Partial](../src/test/clubManagerSeniorProjects.test.tsx) — At Foundry Vale a preseason agreement leases 8,000 extra seats for four seasons. Attendance follows the previous result. The account lists gates and the board share. Verify permanent construction, access pricing and the separate parent stadium.
- [ ] [D28.3](roadmap/december-index.txt#L227) Fund academy facilities · August [3 L127-133][r322] [34 L1293-1298][r319] [34 L1305-1310][r320] [149 L3672-3676][r321] [B L4339-4347][r323]
- [ ] [D28.4](roadmap/december-index.txt#L228) Select sponsor terms · August [33 L1277-1285][r324] [33 L1287][r325] [149 L3677-3678][r326] [D31 L5230-5233][r327]
- [ ] [D28.5](roadmap/december-index.txt#L229) Review operating cash · August [3 L127-133][r322] [4 L184-188][r328] [32 L1233-1239][r329] [32 L1240-1243][r330] [32 L1245-1252][r331] [32 L1253-1256][r332] [32 L1258-1265][r333] [34 L1305-1310][r320] [36 L1364-1368][r334] [59 L1949-1951][r174] [149 L3672-3676][r321] [B L4331-4338][r295] [D30 L5201-5206][r297] [D32 L5249-5253][r335] [P L7639-7643][r162] · [Partial](../src/test/clubManagerTransferBank.test.tsx) — B382. All 60 summer quotes and payments matched under the new fixture order and the current rules. The opening 2005 custom club kept £147.23m and received £32.77m. The current 12 seasons were unchanged. B381. clubManagerFoundingSummer.test.ts caught four short payments before the fix. [Full report](roadmap/evidence.json#L105)
- [ ] [D28.6](roadmap/december-index.txt#L230) Appoint a general manager · August [59 L1945-1946][r293] [149 L3672-3676][r321]

## Staff, coaching and youth development

December [§8][r96] · [§12][r259]

August [29 · Club Manager staff](MASTER-BUILD-SPEC-2026-08.md#L1137) · [37 · Scouting][r336] · [38 · Academy](MASTER-BUILD-SPEC-2026-08.md#L1398) · [D80 · Club Manager academy loop](MASTER-BUILD-SPEC-2026-08.md#L6031) · [D81 · Youth generation][r101] · [D82 · Staff market](MASTER-BUILD-SPEC-2026-08.md#L6063)

### D25 · Coaching

- [ ] [D25.1](roadmap/december-index.txt#L204) Scout opponent tendencies
- [ ] [D25.2](roadmap/december-index.txt#L205) Allocate practice reps · August [57 L1896-1897][r127]
- [ ] [D25.3](roadmap/december-index.txt#L206) Install situational plays
- [ ] [D25.4](roadmap/december-index.txt#L207) Assign assistants · August [29 L1139-1145][r337] [59 L1945-1946][r293] [61 L1987-1988][r338]
- [ ] [D25.5](roadmap/december-index.txt#L208) Unlock coaching specialties · August [27 L1087-1092][r339] [27 L1093-1098][r340] [27 L1099-1105][r341] [28 L1111-1116][r287] [28 L1117-1122][r342] [28 L1124-1131][r343] [28 L1133][r344]
- [ ] [D25.6](roadmap/december-index.txt#L209) Review matchup results

### D26 · Staff

- [ ] [D26.1](roadmap/december-index.txt#L211) Interview candidates · August [29 L1146-1152][r345] [29 L1154-1159][r346] [29 L1160-1163][r347] [78 L2358-2362][r348] [D31 L5223-5229][r349] [D82 L6065-6067][r350]
- [ ] [D26.2](roadmap/december-index.txt#L212) Compare tactical fit · August [29 L1139-1145][r337] [29 L1146-1152][r345] [61 L1987-1988][r338] [78 L2358-2362][r348] [D83 L6075-6077][r315] [D83 L6082][r351]
- [ ] [D26.3](roadmap/december-index.txt#L213) Negotiate staff budget · August [29 L1154-1159][r346] [59 L1947-1948][r352] [D82 L6068-6069][r353]
- [ ] [D26.4](roadmap/december-index.txt#L214) Promote internally · August [29 L1170-1171][r354]
- [ ] [D26.5](roadmap/december-index.txt#L215) Replace poached assistants · August [29 L1165-1169][r355] [29 L1170-1171][r354] [59 L1947-1948][r352] [D82 L6065-6067][r350]
- [ ] [D26.6](roadmap/december-index.txt#L216) Track staff development · August [29 L1154-1159][r346] [29 L1160-1163][r347] [57 L1896-1897][r127] [D82 L6068-6069][r353]

### X029 · Academy

Check — Youth moving to senior squad retain identity and growth history.

- [ ] [X029.1](roadmap/december-index.txt#L904) Choose scout country · August [8 L411-413][r356] [37 L1383-1387][r357] [38 L1400-1408][r358] · [Partial](../scripts/qa/clubManagerAcademyPath.mjs) — [Shared report](#evidence-x029-1)
- [ ] [X029.2](roadmap/december-index.txt#L905) Target a role · August [37 L1383-1387][r357] [38 L1400-1408][r358] · [Partial](../scripts/qa/clubManagerAcademyPath.mjs) — [Shared report](#evidence-x029-1)
- [ ] [X029.3](roadmap/december-index.txt#L906) Set assignment length · [Partial](../scripts/qa/clubManagerAcademyPath.mjs) — [Shared report](#evidence-x029-1)
- [ ] [X029.4](roadmap/december-index.txt#L907) Read monthly intake · August [3 L127-133][r322] [B L4339-4347][r323] [D80 L6033-6037][r121] [D81 L6049-6057][r123] · [Partial](../scripts/qa/clubManagerAcademyPath.mjs) — [Shared report](#evidence-x029-1)
- [ ] [X029.5](roadmap/december-index.txt#L908) Invite trial · August [D80 L6033-6037][r121] · [Partial](../src/test/clubManagerAcademyPath.test.tsx) — [Shared report](#evidence-x029-5)
- [ ] [X029.6](roadmap/december-index.txt#L909) Monitor youth minutes · August [28 L1111-1116][r287] [30 L1183-1185][r289] [D80 L6038-6041][r359] · [Partial](../src/test/clubManagerYouthObjective.test.ts) — B235. Sunderland, ten seasons, 587 board checks and 70 reloads. After a loan, recall and sale the same graduate counted once with 13 league appearances for either buyer. See scripts/qa/clubManagerAcademyReturn.mjs --sunderland. B233. [Full report](roadmap/evidence.json#L120)
- [ ] [X029.7](roadmap/december-index.txt#L910) Delay promotion · August [D80 L6038-6041][r359] · [Partial](../src/test/clubManagerAcademyPath.test.tsx) — [Shared report](#evidence-x029-5)
- [ ] [X029.8](roadmap/december-index.txt#L911) Review release risk · [Partial](../src/test/clubManagerAcademyPath.test.tsx) — [Shared report](#evidence-x029-5)

## Squad selection and tactics

December [§13][r360] · [§19][r85]

August [39 · Squad page][r361] · [40 · Tactics](MASTER-BUILD-SPEC-2026-08.md#L1447) · [41 · Substitutions](MASTER-BUILD-SPEC-2026-08.md#L1474) · [42 · Position change / training][r139] · [D72 · Player position compatibility][r362] · [D73 · Player eligibility][r363] · [G · Universal position compatibility matrix](MASTER-BUILD-SPEC-2026-08.md#L7378)

### D23 · Squad

- [ ] [D23.1](roadmap/december-index.txt#L190) Drag any athlete into a tactical slot / [X025.2](roadmap/december-index.txt#L865) Move a player freely · August [3 L146-149][r364] [40 L1449-1451][r365] [40 L1465-1470][r366] [G L7380-7388][r367] [G L7390-7397][r368] · [Partial](../src/test/clubLineupUndo.test.tsx) — [Shared report](#evidence-d23-1)
- [ ] [D23.2](roadmap/december-index.txt#L191) Use tap-to-swap · August [41 L1481-1485][r238] · [Partial](../src/test/clubLineupUndo.test.tsx) — [Shared report](#evidence-d23-1)
- [ ] [D23.3](roadmap/december-index.txt#L192) Preview out-of-position cost · August [3 L134-140][r240] [76 L2322-2328][r369] [B L4339-4347][r323] [D23 L4999-5001][r106] · [Partial](../src/test/clubLineupUndo.test.tsx) — [Shared report](#evidence-d23-1)
- [ ] [D23.4](roadmap/december-index.txt#L193) Save alternate lineups
- [ ] [D23.5](roadmap/december-index.txt#L194) Auto-fill unlocked slots
- [ ] [D23.6](roadmap/december-index.txt#L195) Assign captain hierarchy · August [56 L1869][r197]

### D24 · Tactics

- [ ] [D24.1](roadmap/december-index.txt#L197) Choose buildup shape · August [40 L1461-1463][r370]
- [ ] [D24.2](roadmap/december-index.txt#L198) Adjust defensive line · August [40 L1459-1460][r371]
- [ ] [D24.3](roadmap/december-index.txt#L199) Set pressing triggers · August [40 L1454-1456][r372]
- [ ] [D24.4](roadmap/december-index.txt#L200) Assign marking · August [40 L1459-1460][r371]
- [ ] [D24.5](roadmap/december-index.txt#L201) Edit set-piece roles
- [ ] [D24.6](roadmap/december-index.txt#L202) Save plans for leads and deficits

### D48 · Touchline

- [ ] [D48.1](roadmap/december-index.txt#L365) Invert a fullback
- [ ] [D48.2](roadmap/december-index.txt#L366) Choose a target for crosses
- [ ] [D48.3](roadmap/december-index.txt#L367) Assign penalty order · [Partial](../src/test/clubManagerShootoutOrder.test.ts) — Managers can set all eleven takers or clear the order. Delegating a shootout uses the saved order and skips anyone no longer on the pitch. The same Real Madrid cup save keeps its result, post-match question and draws when detailed kicks cannot be reconstructed. Public verification remains open.
- [ ] [D48.4](roadmap/december-index.txt#L368) Change pressing after a red card
- [ ] [D48.5](roadmap/december-index.txt#L369) Review shot map
- [ ] [D48.6](roadmap/december-index.txt#L370) Compare goals and assists by competition · [Partial](../src/test/cmLeagueLeadersCard.test.tsx) — Club Manager searches the full scorer table without changing rank. Cup-only scorers remain unranked. My squad separates competition goals and explains incomplete tracking. A four-club check reconciled scorer credit in 214 matches including substitute goals, own goals and a shootout. Historical records without a league line remain incomplete.

### X025 · Team sheets

Check — Out-of-role placement is allowed with clear effects while match eligibility still applies.

- [ ] [X025.1](roadmap/december-index.txt#L864) Name a formation · August [40 L1449-1451][r365] · [Partial](../src/test/managerPlanRename.test.tsx) — B363. Save a formation in Match plans, then rename it after rotating the active XI. Rename keeps all eleven saved player IDs, duties, custom positions, instructions, set pieces and shootout order. Tested both plan versions, a refused write and a changed save slot. scripts/qa/clubManagerTacticsBrowser.mjs --founding --rename checked five custom club eras on Chromium and WebKit. Published checks remain open.
- [ ] [X025.3](roadmap/december-index.txt#L866) Set in-possession shape · August [40 L1465-1470][r366] · [Partial](../src/test/clubManagerPhaseShapes.test.ts) — [Shared report](#evidence-x025-3)
- [ ] [X025.4](roadmap/december-index.txt#L867) Set defensive shape · August [40 L1465-1470][r366] · [Partial](../src/test/clubManagerPhaseShapes.test.ts) — [Shared report](#evidence-x025-3)
- [ ] [X025.5](roadmap/december-index.txt#L868) Mirror flanks · [Partial](../src/test/TacticsScreen.freePositions.test.tsx) — B285. Mirror flanks transfers moves between opposite pairs of slots in every preset. The XI, keeper, single central slots and duties stay in place. Checked overlapping and fractional coordinates, rejection, retry and two reflections. In scripts/qa/clubManagerTacticsBrowser.mjs --founding, swapped the starting wingers, moved the right wing, mirrored the tactics, reloaded and mirrored back across five eras in Chromium and WebKit. More match balance and published checks remain open.
- [ ] [X025.6](roadmap/december-index.txt#L869) Swap wingers · [Partial](../scripts/qa/clubManagerTacticsBrowser.mjs) — [Shared report](#evidence-x025-6)
- [ ] [X025.7](roadmap/december-index.txt#L870) Assign emergency keeper · [Partial](../src/test/clubManagerEmergencyKeeper.test.tsx) — B287. scripts/qa/clubManagerKeeperBrowser.mjs --bench checked 30 early, repeated and dismissal cases on Chromium and WebKit with substitutions still available across all five starts. B286. Club Manager can put an eligible player already on the pitch in goal after a dismissal or injury. Live tactics shows the fit cost. [Full report](roadmap/evidence.json#L75)
- [ ] [X025.8](roadmap/december-index.txt#L871) Restore last legal XI · [Partial](../scripts/qa/clubManagerTacticsBrowser.mjs) — [Shared report](#evidence-x025-6)

Shared decisions · X025.2 → D23.1

### X026 · Instructions

Check — Two opposing instructions identify the conflict before kickoff.

- [ ] [X026.1](roadmap/december-index.txt#L874) Overlap outside · August [40 L1461-1463][r370] · [Partial](../src/test/clubManagerFlank.test.ts) — B288. clubManagerFlank.ts sends the fullback past the winger. Checked 100 paired draws against holding back, both sides at kickoff, counters, match reports and changing sides on reload. B295 added projected players and warnings for conflicting runs and duties at kickoff. More instructions and published checks remain open.
- [ ] [X026.2](roadmap/december-index.txt#L875) Underlap inside · [Partial](../scripts/qa/clubManagerUnderlapBalance.mjs) — B295. Underlap on either side sends the fullback inside and credits the winger. Reopened 400 halves, including every underlap goal across five eras. Check replacement runs and full-season balance.
- [ ] [X026.3](roadmap/december-index.txt#L876) Check short · [Partial](../src/test/clubManagerFlank.test.ts) — B296. Checking short finds an available forward. Tested substitutions, dismissals and reloads. In 4,004 calls it lost the ball 507 times. Check more opponents and longer series.
- [ ] [X026.4](roadmap/december-index.txt#L877) Attack far post · August [40 L1461-1463][r370] · [Partial](../scripts/qa/clubManagerUnderlapBalance.mjs) — B296. Far-post runs scored 138 times, or 152 with Hold width. Checked the scorer and passer after reload on 411 goals across both new routes. Longer balance and published checks remain.
- [ ] [X026.5](roadmap/december-index.txt#L878) Hold width · August [40 L1454-1456][r372] · [Partial](../scripts/qa/clubManagerUnderlapBrowser.mjs) — B295. Hold width keeps the winger outside on the called route and flags a clash with an overlap or inside-forward duty. Twelve kickoff and resume checks passed. Check other shapes, full seasons and a published build.
- [ ] [X026.6](roadmap/december-index.txt#L879) Track runner · August [40 L1452-1453][r105] · [Partial](../src/test/clubManagerFlank.test.ts) — B297. Cover one lane or give a player the job. Tested substitution, automatic cover at 67 and 90+2, clearing and restoring the job. Check live dismissals on a published build. B298. Two live reds and one injury in each of Chromium and WebKit on phones triggered cover. Reassigned and reloaded without a substitution. See scripts/qa/clubManagerMarkingExit.mjs.
- [ ] [X026.7](roadmap/december-index.txt#L880) Mark tightly · August [40 L1459-1460][r371] · [Partial](../scripts/qa/clubManagerMarkingBalance.mjs) — B297. Compared three defensive lines in five eras. On a standard line tight marking won 596 of 1,543 duels and lost 484. In 570 league games it allowed 732 goals. Check more clubs under normal board pressure. B298. Five clubs in five eras under ordinary board pressure. Compare full schedules separately because early sackings shorten exposure. See scripts/qa/clubManagerMarkingSeasons.mjs --pressure.
- [ ] [X026.8](roadmap/december-index.txt#L881) Stay forward on counters · [Partial](../scripts/qa/clubManagerUnderlapBrowser.mjs) — B297. A forward stays up for a counter at the cost of one covering player. Checked manual marking and staying up across 12 browser cases and 250 goal and assist pairs in simulation. Check published live changes. B298. Repeated the kickoff orders in 12 browser cases. Checked both stay-forward variants with ordinary board pressure in five eras.

### X027 · Dead balls

Check — An absent taker falls through to the next eligible athlete.

- [ ] [X027.1](roadmap/december-index.txt#L884) Assign left corners · [Partial](../src/test/clubManagerCornerDelivery.test.ts) — [Shared report](#evidence-x027-1)
- [ ] [X027.2](roadmap/december-index.txt#L885) Assign right corners · [Partial](../src/test/clubManagerCornerDelivery.test.ts) — [Shared report](#evidence-x027-1)
- [ ] [X027.3](roadmap/december-index.txt#L886) Select long free kicks · [Partial](../src/lib/clubManagerKickOrders.ts) — B293. Separate long direct free kicks in Tactics, the match feed and final report. In 1,280 paired finishes, 940 long attempts included 37 goals. Goal totals held for both teams. Distance is a simulation assumption. Taker skill calibration and live site checks remain open.
- [ ] [X027.4](roadmap/december-index.txt#L887) Set near-post runner · [Partial](../src/test/clubManagerCornerCover.test.tsx) — B294. Train a named near-post run. Checked paid training, old orders, injury, dismissal, substitution, shot, assist and review. Twelve Chromium and WebKit cases covered both flags across five eras. Season balance and published checks remain open.
- [ ] [X027.5](roadmap/december-index.txt#L888) Keep defenders back · [Partial](../scripts/qa/clubManagerCornerBalance.mjs) — B294. Leave zero, one or two eligible defenders back. The same 1,230 corners produced 94, 45 and 15 opposing shots on the break. Check other clubs, full-season rates and the published build.
- [ ] [X027.6](roadmap/december-index.txt#L889) Choose short routine · [Partial](../src/test/clubManagerCornerTraining.test.tsx) — B288. Book a short corner through the training desk. Checked cost, cancellation, loss of the selected taker, the short return and actual assist credit. Still needs longer careers, device and published checks.
- [ ] [X027.7](roadmap/december-index.txt#L890) Rank backup takers · [Partial](../src/test/clubManagerKickOrders.test.ts) — B293. Rank two backups for five jobs. Checked substitutions, injury, dismissal, save, match plans, invalid orders and old saves. scripts/qa/clubManagerKickOrders.mjs ran 12 browser cases across five eras. Season balance and published checks remain open.
- [ ] [X027.8](roadmap/december-index.txt#L891) Practice shootout order · [Partial](../src/test/clubManagerPenaltyRoom.test.ts) — B288. The penalty room uses the next opponent and compares two taker orders on the same draws. Checked late takeover, stale calls, shootout outcomes and eligible replacements. Still needs end-to-end transfer of the practice order into a competition across saves.

### X028 · Touchline

Check — A queued multi-player switch consumes the correct windows.

- [ ] [X028.1](roadmap/december-index.txt#L894) Warm a substitute · [Partial](../src/lib/clubManagerTouchline.ts) — B292. Prepare three substitutes, recall one and save two fitness points for five minutes of actual preparation. scripts/qa/clubManagerDoubleSub.mjs --warmups covered 12 saved matches in five eras and two browsers. The touchline section of scripts/simCmSubs.mjs kept the warm-up through extra time in 24 knockouts. Full balance and published checks remain open. B314. src/test/clubManagerFaCupTeamSheet.test.ts checks a warmup after reload. A named defender can prepare. A fit reserve keeper left off the team sheet cannot.
- [ ] [X028.2](roadmap/december-index.txt#L895) Queue double switch · [Partial](../scripts/qa/clubManagerDoubleSub.mjs) — B290. Plan both swaps on the live sheet. In five eras across two browsers, confirmed both at the same minute, reloaded and compared the two replacements, remaining subs and stoppages. No tactical or second-half change is required. Checked both at the extra-time break and at minute 95 in 24 ties. Retest on a published build.
- [ ] [X028.3](roadmap/december-index.txt#L896) Cancel pending change · [Partial](../src/components/club-manager/DoubleSubPlanner.tsx) — B290. Cancel the queued pair or leave the sheet before committing. Twelve local browser cases checked that the draft cleared and preserved the original substitutions and lineup. Recheck on the published build and across an interrupted session. B310. Invalidating either incoming player or the second outgoing player clears only the affected choice. If two switches are no longer possible the manager can cancel. No change is charged on rejection. See src/test/clubManagerPendingSub.test.tsx.
- [ ] [X028.4](roadmap/december-index.txt#L897) Check remaining windows · [Partial](../src/test/clubManagerDismissalPlan.test.ts) — B290. The final stoppage now covers both swaps in one decision. Rejected a stale clock, re-entry, a duplicate, an unregistered reserve and one change too many without redrawing. B289. At 2, 4 and 6 minutes used all three windows. [Full report](roadmap/evidence.json#L70)
- [ ] [X028.5](roadmap/december-index.txt#L898) Switch captain · [Partial](../src/test/clubManagerDismissalPlan.test.ts) — B291. The live armband follows eligible players, a manager handover and a saved clock. scripts/qa/clubManagerDoubleSub.mjs --captain covered replacement, a new appointment and reload in both browsers and five eras. The regular captain stays in place for the next match. Published checks remain open. B312. A substitute took the armband after a double change. Verified locally that it passed to an eligible teammate only at the saved minute of an injury or dismissal in regulation and extra time. The club captain remained unchanged.
- [ ] [X028.6](roadmap/december-index.txt#L899) Order time management · [Partial](../scripts/qa/clubManagerDoubleSub.mjs) — B292. One late instruction per period. Slow it down and Hurry up changed both scoring rates in 1,280 paired finishes. Twelve 90+1 leads reopened in two browsers. Twenty-four knockout returns took another decision in extra time. See docs/SOCCER-ACCEPTANCE.md for assumptions and outstanding checks.
- [ ] [X028.7](roadmap/december-index.txt#L900) React to extra time · [Partial](../scripts/simCmSubs.mjs) — B396. Inter and Cesena share 19 January with two last-16 results. Eight live Coppa ties and 29 moves retained the previous scores, including the Monday game before the semifinal. B395. From Madrid, Coppa semifinal results follow the May dates. Five delayed Serie A scores still appear early in the original round. B394. [Full report](roadmap/evidence.json#L73)
- [ ] [X028.8](roadmap/december-index.txt#L901) Replace dismissed goalkeeper legally · [Partial](../src/test/clubManagerEmergencyKeeper.test.tsx) — B289. scripts/qa/clubManagerKeeperBrowser.mjs covered red cards and injuries after all changes in five eras and two browsers. Reopened with ten active players and the selected keeper, without consuming another change. Check an eligible reserve replacing an outfielder in one decision with a window left. B313. [Full report](roadmap/evidence.json#L74)

## Scouting, transfers and loans

December [§14][r175] · [§19][r85]

August [35 · Transfer engine][r373] · [37 · Scouting][r336] · [140 · New game idea: Deadline Day](MASTER-BUILD-SPEC-2026-08.md#L3574) · [145 · New game idea: Scout Combine](MASTER-BUILD-SPEC-2026-08.md#L3632) · [D33 · Club Manager negotiation timer](MASTER-BUILD-SPEC-2026-08.md#L5257) · [D34 · Club Manager transfer AI](MASTER-BUILD-SPEC-2026-08.md#L5270) · [D35 · Club Manager player value model][r99] · [H · Player search/selection rule](MASTER-BUILD-SPEC-2026-08.md#L7415)

### D29 · Discovery

- [ ] [D29.1](roadmap/december-index.txt#L232) Assign regions · August [8 L411-413][r356] [37 L1383-1387][r357] [38 L1400-1408][r358] [D80 L6033-6037][r121]
- [ ] [D29.2](roadmap/december-index.txt#L233) Filter role requirements · August [37 L1383-1387][r357] [38 L1400-1408][r358]
- [ ] [D29.3](roadmap/december-index.txt#L234) Set scouting hours
- [ ] [D29.4](roadmap/december-index.txt#L235) Follow a prospect · August [38 L1410-1415][r119] [58 L1924-1927][r374] [59 L1943-1944][r375] [60 L1965-1966][r376] [142 L3603-3605][r377] [D80 L6038-6041][r359]
- [ ] [D29.5](roadmap/december-index.txt#L236) Watch recent performances · August [D35 L5295-5299][r378]
- [ ] [D29.6](roadmap/december-index.txt#L237) Track report age · August [59 L1943-1944][r375] [D31 L5223-5229][r349]

### D34 · Transfer desk

- [ ] [D34.1][r379] Enquire about price · August [35 L1318-1324][r380] [35 L1329-1334][r381] [35 L1354-1358][r382] [36 L1364-1368][r334] [36 L1370-1375][r383] [36 L1377][r114] [140 L3576-3581][r384] [D34 L5272-5277][r385] [D35 L5288-5293][r104] [D35 L5295-5299][r378] [D35 L5301][r112] [P L7639-7643][r162] · [Partial](../src/test/clubManagerTransferInstalments.test.ts) — The seller quotes a price before personal terms. Cash and a guaranteed payment count at their stated values. See scripts/qa/clubManagerGermanMarket.mjs for historical price, ownership and sale records. In --browser mode touch and keyboard checks used the league filter, release clause, reload and both club pages. [Full report](roadmap/evidence.json#L106)
- [ ] [D34.2](roadmap/december-index.txt#L268) Offer cash plus a player · August [35 L1329-1334][r381] · [Partial](../src/test/clubManagerDealMoment.test.tsx) — The Buy screen combined a fee and an eligible reserve. The seller accepted, personal terms completed, the reserve left the squad and his departure was recorded. The full eligible list matched the squad. B298. New bids show credit, cash and prior sell-on separately. [Full report](roadmap/evidence.json#L107)
- [ ] [D34.3](roadmap/december-index.txt#L269) Schedule installments · August [32 L1253-1256][r332] [35 L1329-1334][r381] · [Partial](../src/test/clubManagerTransferInstalments.test.ts) — A guaranteed payment can be deferred to next summer. It is booked on signing, persists after resale and settles once. Tests cover reserves, arrears, switching jobs and reload. Batch 95 kept the last penny above a £5m reserve when paying a £10,000 instalment. [Full report](roadmap/evidence.json#L108)
- [ ] [D34.4](roadmap/december-index.txt#L270) Set sell-on share · August [35 L1329-1334][r381] · [Partial](../scripts/simDealDepth.mjs) — The contract retained a 20% sell-on. Reselling for 30 million increased the selling club’s balance by 24 million. Check the previous club’s own ledger and other disposal routes separately. Batch 103 followed three summer returns to Freiburg and six immediate appointments across current and older rules. [Full report](roadmap/evidence.json#L125)
- [ ] [D34.5](roadmap/december-index.txt#L271) Add performance bonuses · August [35 L1325-1327][r386] [35 L1329-1334][r381] [35 L1347-1352][r186] [D36 L5310-5314][r187] · [Partial](../src/test/clubManagerAppearanceFees.test.ts) — A senior league appearance clause charges once on the fifth or fifteenth appearance. Used substitutes count. Unused substitutes and European matches do not. Tested arrears, loans and identity after transfers. Other bonus types need separate checks. Batch 95 checked a fifth appearance, two partial receipts on one date and a return to the buyer after a move to Everton. The debt stayed with Villa and settled once on reappointment.
- [ ] [D34.6](roadmap/december-index.txt#L272) Negotiate personal terms · August [3 L127-133][r322] [4 L184-188][r328] [6 L275-279][r108] [35 L1325-1327][r386] [35 L1342-1346][r182] [35 L1347-1352][r186] [39 L1426-1429][r387] [39 L1437-1440][r388] [125 L3322-3325][r389] [140 L3576-3581][r384] [166 L3987-3992][r302] [B L4331-4338][r295] [D8 L4732-4737][r390] [D36 L5315][r184] [D36 L5318][r181] [D36 L5320-5323][r391] [D158 L7220-7226][r392] [P L7639-7643][r162] · [Partial](../src/test/clubManagerDealMoment.test.tsx) — Tested player demands, counteroffers, wage and bonus costs, agreed length, release clause and a signed deal. Young players cannot accept adult terms. In src/test/clubManagerGermanMarket.test.tsx a deal reopened before personal terms paid the agreed fee plus the bonus on all five settings. [Full report](roadmap/evidence.json#L110)

### D35 · Loans

- [ ] [D35.1](roadmap/december-index.txt#L274) Split wages · August [140 L3576-3581][r384] · [Partial](../src/test/clubManagerLoanWages.test.ts) — B354. Loans only shows an affordable wage share and its fee when the full wage breaches the cap. The price filter, money held for a January purchase and the full wage after purchase all matter. scripts/qa/clubManagerPromotedLoan.mjs reopened a Cardiff loan in both browsers at two sizes. [Full report](roadmap/evidence.json#L111)
- [ ] [D35.2](roadmap/december-index.txt#L275) Promise playing time · August [39 L1426-1429][r387] [39 L1437-1440][r388] [D37 L5337-5338][r393] · [Partial](../src/test/clubManagerSeniorProjects.test.tsx) — A four-season development agreement guarantees ten starts of at least 70 minutes to the one assigned prospect per year. The summer point requires 900 minutes and room below both 85 and the player’s potential. Negotiating promises with an outside loan club remains separate. B312. In new careers a player unhappy about missed minutes no longer gets a weekly bonus for a bigger title. Six squad mood checks and the 80 paired seasons in scripts/simRoles.mjs cover broken promises. See src/test/clubManagerRoleMood.test.ts.
- [ ] [D35.3](roadmap/december-index.txt#L276) Set recall window · [Partial](../src/test/clubManagerLoanPlanIntegration.test.ts) — Recall checks the regular window, cost, player identity and squad capacity. The current rules constrain recall. Selecting an individual recall window is still open. B337. src/test/clubManagerLoanSquads.test.ts checks registration with the host, recall and the block on a second paid loan across five eras. [Full report](roadmap/evidence.json#L112)
- [ ] [D35.4](roadmap/december-index.txt#L277) Offer purchase option · August [35 L1337-1340][r394] · [Partial](../src/test/clubManagerLoanPlanIntegration.test.ts) — B222 separates manual hosts from the automatic buyer shortlist and checks world membership, registration and available fees at preview and commitment. In careers with recruitment checks, proposed manual loans also respect the 84 rating ceiling and the host’s estimated wage room. [Full report](roadmap/evidence.json#L113)
- [ ] [D35.5](roadmap/december-index.txt#L278) Agree mandatory purchase trigger · August [35 L1337-1340][r394] · [Partial](../src/test/clubManagerLoanPurchase.test.ts) — B343. A new borrowing club can reserve an agreed January price. Still on loan at the summer deadline locks the deal. Tests compare optional, plain and binding terms on a single offer. scripts/qa/clubManagerLoanPurchase.mjs covers both clubs, a third job, dismissal, real calendars and 11 registrations across five eras. Lender proposals, appearance conditions, the timed game and published verification remain open.
- [ ] [D35.6](roadmap/december-index.txt#L279) Review usage at parent club · [Partial](../src/test/clubManagerLoanPlanMounted.test.tsx) — The parent club can save a weekly review and recall an eligible player. The second club shows each match, opponent, score and minutes. Its season account keeps starts, substitute appearances, total minutes and the last observed rating. Exact minutes elsewhere still need checking. B337. [Full report](roadmap/evidence.json#L115)

### X030 · Transfers

Check — Contracted players never reach free agency solely because a new year began.

- [ ] [X030.2](roadmap/december-index.txt#L915) Offer future start · [Partial](../src/test/clubManagerSummerOffer.test.tsx) — B238. A January option remains on the March shortlist after actual calendar play. Bid suggestions respect both the window and the seller. See scripts/qa/clubManagerAcademyPath.mjs --browser. B237. A reported option blocks July talks for Harry Maguire. Conflicting reports exclude Bruno Fernandes. [Full report](roadmap/evidence.json#L121)
- [ ] [X030.3](roadmap/december-index.txt#L916) Check permit requirement · [Partial](../src/test/clubManagerPermit.test.tsx) — B238. English work permit scenarios cover exceptions, youth evidence and the places required by both clubs for a domestic ESC loan. Local checks exercised all 2,020 allocation combinations. No endorsement or place is written. See scripts/qa/clubManagerPermit.mjs. [Full report](roadmap/evidence.json#L117)
- [ ] [X030.4](roadmap/december-index.txt#L917) Negotiate buyback · August [35 L1335-1336][r395] · [Partial](../scripts/simCmTransferBuyback.mjs) — Accepting the fixed buyback pays less now and preserves a right to negotiate a return next season. Tested ownership, expiry, reload, an earlier sell-on and single exercise after 54 matches. Changing the strike from 125% to 150% failed the quote check. [Full report](roadmap/evidence.json#L124)
- [ ] [X030.5](roadmap/december-index.txt#L918) Propose swap from full squad · August [35 L1329-1334][r381] · [Partial](../scripts/qa/clubManagerFullSwap.mjs) — The swap selector listed every eligible player from the squad. A reserve outside the starting eleven completed the exchange and left the original club. B298. Started exchanges at the limit in five eras and preserved three clubs’ reserved places. Club Manager checked availability and registration on both sides. [Full report](roadmap/evidence.json#L123)
- [ ] [X030.6](roadmap/december-index.txt#L919) Request loan extension · [Partial](../src/test/clubManagerLoanExtension.test.tsx) — B227 tested changes of employer in all five eras with scripts/qa/clubManagerJanuaryJobs.mjs. January cannot reopen or grant back spent weeks. The same deadline rules settle the hiring club’s offers. The extension requires enough time on the parent contract. [Full report](roadmap/evidence.json#L122)
- [ ] [X030.7](roadmap/december-index.txt#L920) List surplus player · [Partial](../scripts/qa/clubManagerBuyerBrowser.mjs) — From Sell, list a reserve, compare prices, approach a buyer and reopen the saved request. The sale pays the net fee after the former club’s share and removes the player exactly once. Check more historical windows and published behavior. [Full report](roadmap/evidence.json#L139)
- [ ] [X030.8](roadmap/december-index.txt#L921) Unlist after injury · [Partial](../src/test/clubManagerBuyerFinder.test.tsx) — Sell shows an injury return date or the weeks left and an Unlist action. An unanswered request is cancelled. The separate saved offer survives removal and reload on mobile and desktop in scripts/qa/clubManagerBuyerBrowser.mjs. Check live ads and published behavior. [Full report](roadmap/evidence.json#L140)

Shared decisions · X030.1 → D46.5

## Contracts, free agents and registration

December [§14][r175] · [§15][r176]

August [32 · Finance system][r316] · [35 · Transfer engine][r373] · [144 · New game idea: Contract Chaos](MASTER-BUILD-SPEC-2026-08.md#L3620) · [D36 · Player contract system][r179]

### D36 · Free agency

- [ ] [D36.1](roadmap/december-index.txt#L281) Invite a trialist · August [63 L2024][r396]
- [ ] [D36.2](roadmap/december-index.txt#L282) Pitch roster role · August [59 L1943-1944][r375] [61 L1982][r397]
- [ ] [D36.3](roadmap/december-index.txt#L283) Schedule visits
- [ ] [D36.4](roadmap/december-index.txt#L284) Bid against rivals · August [59 L1943-1944][r375] [60 L1964-1964][r398] [61 L1982][r397] [62 L2006-2007][r399] [63 L2024][r396]
- [ ] [D36.5](roadmap/december-index.txt#L285) Set walk-away price · August [59 L1943-1944][r375] [61 L1982][r397] [D33 L5259-5264][r188]
- [ ] [D36.6](roadmap/december-index.txt#L286) Track unsigned veterans · [Partial](../src/test/clubManagerRivalReleases.test.tsx) — B211 shows those positions before signing and matches the paid registration after a reload. See src/test/clubManagerReleasedPositions.test.ts. B210 checks secondary positions when re-signing from abbreviated release records in 2005, 2010, 2015 and 2020. See src/test/clubManagerReleasedPositions.test.ts. [Full report](roadmap/evidence.json#L103)

### D37 · Contracts

- [ ] [D37.1](roadmap/december-index.txt#L288) Offer option years · August [60 L1962-1962][r400]
- [ ] [D37.2](roadmap/december-index.txt#L289) Set guarantees · August [59 L1938-1940][r401] [60 L1962-1962][r400] [61 L1986][r402]
- [ ] [D37.3](roadmap/december-index.txt#L290) Negotiate release clause · August [35 L1341][r403] [35 L1347-1352][r186] [D36 L5316-5317][r185] · [Partial](../src/test/clubManagerDealMoment.test.tsx) — The agent countered only the wage shortfall. The signed exit price survived reload and a discounted buyout still required the signing bonus. Verify other leagues and transfer routes separately. In a separate release clause check, £39m plus a £14.7m bonus left £15.32m of £69.02m. The same deal failed one penny short.
- [ ] [D37.4](roadmap/december-index.txt#L291) Request movement consent
- [ ] [D37.5](roadmap/december-index.txt#L292) Review projected cap · August [59 L1938-1940][r401] [60 L1959-1961][r404] [141 L3589-3593][r405]
- [ ] [D37.6](roadmap/december-index.txt#L293) Extend before expiry · August [60 L1962-1962][r400] [61 L1986][r402] [140 L3576-3581][r384] [D31 L5223-5229][r349] [D36 L5307-5309][r406] [D36 L5320-5323][r391] · [Partial](../src/lib/clubManager.ts) — Earlier extensions and ten-year adult terms are in the club contract flow. See scripts/qa/clubManagerHistoricalRenewals.mjs for renewal fees, contract lengths and squad retention across 48 historical seasons. Retain the youth limit and verify release behavior.

### D38 · Roster compliance

- [ ] [D38.1](roadmap/december-index.txt#L295) Inspect illegal roster reason · August [59 L1938-1940][r401] [61 L1983][r407] · [Partial](../src/test/clubManagerUclRegistration.test.ts) — [Shared report](#evidence-d38-1)
- [ ] [D38.2](roadmap/december-index.txt#L296) Compare cut consequences · August [61 L1983][r407]
- [ ] [D38.3](roadmap/december-index.txt#L297) Process waivers · August [61 L1983][r407]
- [ ] [D38.4](roadmap/december-index.txt#L298) Assign reserve status · August [61 L1983][r407] [62 L2009][r408]
- [ ] [D38.5](roadmap/december-index.txt#L299) Replace injured player · August [62 L2009][r408] [D31 L5230-5233][r327] · [Partial](../src/test/clubManagerUclRegistration.test.ts) — [Shared report](#evidence-d38-1)
- [ ] [D38.6](roadmap/december-index.txt#L300) Recheck deadline eligibility · August [62 L2006-2007][r399] [140 L3583][r409] · [Partial](../src/test/clubManagerUclRegistration.test.ts) — [Shared report](#evidence-d38-1)

### X031 · Registration

Check — A league-eligible player can still be correctly unavailable for a cup.

- [ ] [X031.1](roadmap/december-index.txt#L924) Inspect homegrown count · [Partial](../src/test/clubManagerTrainingHistory.test.tsx) — [Shared report](#evidence-x031-1)
- [ ] [X031.2](roadmap/december-index.txt#L925) Review foreign slots · [Partial](../src/test/clubManagerForeignPlaces.test.tsx) — Club Manager shows the five-place game rule in supported Asian leagues and lists who uses a place, including loans in both directions. The Mito Hollyhock check compares a full squad, home and foreign signings and a departure against the transfer decision after reload. Check other leagues and country rules.
- [ ] [X031.3](roadmap/december-index.txt#L926) Separate domestic roster · [Partial](../src/test/clubManagerUclRegistration.test.ts) — [Shared report](#evidence-d38-1)
- [ ] [X031.4](roadmap/december-index.txt#L927) Choose continental roster · [Partial](../src/test/clubManagerUclRegistration.test.ts) — [Shared report](#evidence-d38-1)
- [ ] [X031.5](roadmap/december-index.txt#L928) Check cup eligibility · [Partial](../src/test/clubManagerUclRegistration.test.ts) — [Shared report](#evidence-d38-1)
- [ ] [X031.6](roadmap/december-index.txt#L929) Identify exempt youth · [Partial](../src/test/clubManagerTrainingHistory.test.tsx) — [Shared report](#evidence-x031-1)
- [ ] [X031.7](roadmap/december-index.txt#L930) Preview deadline changes · [Partial](../src/test/clubManagerUclRegistration.test.ts) — [Shared report](#evidence-d38-1)
- [ ] [X031.8](roadmap/december-index.txt#L931) Fill last slot manually · [Partial](../src/test/clubManagerUclRegistrationUi.test.tsx) — Choose the last available place, see why a twenty-sixth name is invalid, and submit the selected squad. Review the surviving names in a damaged list before restoring them. Failed saves preserve the original. Check the published build.

## Competition rules, tables and promotion

December [§10][r217] · [§19][r85]

August [46 · Competitions engine](MASTER-BUILD-SPEC-2026-08.md#L1598) · [47 · Tables and brackets](MASTER-BUILD-SPEC-2026-08.md#L1630) · [117 · Historical era architecture][r410] · [D76 · Competition rule test suite](MASTER-BUILD-SPEC-2026-08.md#L5961) · [D77 · Football competition examples](MASTER-BUILD-SPEC-2026-08.md#L5977)

### D43 · League center

- [ ] [D43.1](roadmap/december-index.txt#L330) Sort standings · August [3 L134-140][r240] [6 L348-354][r411] [47 L1632-1638][r412] [47 L1639-1643][r413] [47 L1645-1646][r414] [125 L3326-3330][r301] [166 L3981-3986][r75] [B L4339-4347][r323] [D30 L5195-5200][r310] · [Partial](../src/test/soccerCareerContinentalLeagues.test.tsx) — [Shared report](#evidence-d43-1)
- [ ] [D43.2](roadmap/december-index.txt#L331) Explain tiebreakers · August [3 L134-140][r240] [6 L320-324][r415] [6 L348-354][r411] [D76 L5963-5971][r416] · [Partial](../src/lib/clubManagerSpanishPlayoffs.ts) — [Shared report](#evidence-d43-2)
- [ ] [D43.3](roadmap/december-index.txt#L332) Follow playoff picture · August [6 L320-324][r415] [46 L1612-1614][r417] [47 L1648-1654][r418] [D77 L5984-5987][r419] [D99 L6332-6333][r212] · [Partial](../src/test/clubManagerSpanishPlayoffs.test.ts) — [Shared report](#evidence-d43-3)
- [ ] [D43.4](roadmap/december-index.txt#L333) Inspect relegation risk · August [6 L320-324][r415] [46 L1612-1614][r417] [D77 L5984-5987][r419] [D135 L6901-6903][r420] · [Partial](../src/test/soccerCareerContinentalLeagues.test.tsx) — [Shared report](#evidence-d43-1)
- [ ] [D43.5](roadmap/december-index.txt#L334) Preview qualification paths · August [6 L348-354][r411] [6 L355-356][r421] [46 L1619-1620][r422] [47 L1639-1643][r413] [47 L1648-1654][r418] [47 L1658-1658][r423] [155 L3758-3763][r268] [D76 L5963-5971][r416] · [Partial](../scripts/qa/careerCupDefenceAudit.mjs) — B402. The Serie B table explains the 10 and 15 point thresholds and the former 14 point qualification limit. Tests cover two to six entrants. B240. Checked the source lists for 21 Italian opening fields. Across both ages, 126 paths qualified directly, 32 needed a qualifier and 682 were outside. [Full report](roadmap/evidence.json#L141)
- [ ] [D43.6](roadmap/december-index.txt#L335) Watch out-of-town scores · [Partial](../src/test/soccerCareerContinentalLeagues.test.tsx) — [Shared report](#evidence-d43-1)

### D47 · Club pyramid

- [ ] [D47.1](roadmap/december-index.txt#L358) Run youth intake · August [D21 L4966-4967][r213] · [Partial](../src/test/historicalIntakes.test.tsx) — [Shared report](#evidence-d47-1)
- [ ] [D47.2](roadmap/december-index.txt#L359) Promote an academy player · [Partial](../src/test/historicalIntakes.test.tsx) — [Shared report](#evidence-d47-1)
- [ ] [D47.3](roadmap/december-index.txt#L360) Register competition squads · [Partial](../scripts/qa/clubManagerEraLists.mjs) — B421. Club Manager reads the reserve list for the game date and preserves a loan across a change of club or a recall. Older squads keep their original birth-year matching order. See src/test/clubManagerRegistrationIndex.test.ts and src/lib/clubManagerReserves.test.ts. [Full report](roadmap/evidence.json#L8)
- [ ] [D47.4](roadmap/december-index.txt#L361) Manage fixture congestion · [Partial](../src/test/clubManagerFixtureAdjustments.test.tsx) — [Shared report](#evidence-d47-4)
- [ ] [D47.5](roadmap/december-index.txt#L362) Qualify through cup routes · August [D135 L6901-6903][r420] · [Partial](../src/test/soccerCareerDomesticFinalSettlement.test.ts) — Play an eligible domestic final after the league. A Bayern win gave Dortmund the runner-up berth in the German Supercup. A Dortmund win gave them the cup berth. Both season records, the phone, the trophy and the qualification agreed after reload. [Full report](roadmap/evidence.json#L163)
- [ ] [D47.6](roadmap/december-index.txt#L363) Survive promotion on a tight budget · August [D135 L6901-6903][r420] · [Partial](../scripts/qa/clubManagerPromotionBudget.mjs) — B419. Checked all 11 stay-on forecasts and five forced moves across 16 seasons of the expanded Italian world in scripts/qa/clubManagerLegaPro.mjs. Compared the first 18 reloads with the old rules and checked 49 reloads of the new career. B418. [Full report](roadmap/evidence.json#L164)

### X032 · Competition

Check — Shootout kicks do not inflate career goal totals.

- [ ] [X032.1](roadmap/december-index.txt#L934) Inspect aggregate result · August [46 L1608-1611][r424] [46 L1615-1616][r425] [D77 L5984-5987][r419] · [Partial](../src/test/clubManagerSpanishPlayoffs.test.ts) — [Shared report](#evidence-d43-3)
- [ ] [X032.2](roadmap/december-index.txt#L935) Check era-specific tiebreak · August [6 L320-324][r415] [6 L339-347][r426] [6 L355-356][r421] [46 L1600-1602][r427] [46 L1615-1616][r425] [46 L1622-1626][r428] [125 L3326-3330][r301] [166 L3993-3994][r429] [D76 L5963-5971][r416] [D76 L5973][r273] [D77 L5979-5983][r430] · [Partial](../src/lib/clubManagerSpanishPlayoffs.ts) — [Shared report](#evidence-d43-2)
- [ ] [X032.3](roadmap/december-index.txt#L936) View group permutations · August [46 L1604-1607][r431] [46 L1622-1626][r428] [D77 L5979-5983][r430] · [Partial](../src/test/clubManagerFinalNight.test.tsx) — Try final matchday scores in Club Manager. Matched 40 historical groups across all four start years and the two modern 36-team tables. Requires complete recorded fixtures and matching totals. Check Europa League tiebreak differences, older structures and published play. [Full report](roadmap/evidence.json#L157)
- [ ] [X032.4](roadmap/december-index.txt#L937) Follow coefficient changes where supported · August [46 L1617-1618][r432] · [Partial](../src/lib/soccerEuropeanPoints.ts) — Soccer Career and Club Manager show the Champions League component for 2021-22 through 2023-24. Both readers match the 72 published club totals in scripts/qa/soccerEuropeanCoefficientCampaigns.mjs. Twelve manager campaigns preserved the points after a move and before the final. Pending first legs earn nothing until their scores are known. Five-year records, other competitions, the association floor, additional eras and published verification remain open.
- [ ] [X032.5](roadmap/december-index.txt#L938) Review fixture rearrangement · [Partial](../src/test/clubManagerFixtureAdjustments.test.tsx) — [Shared report](#evidence-d47-4)
- [ ] [X032.6](roadmap/december-index.txt#L939) See playoff draw · August [46 L1612-1614][r417] [46 L1617-1618][r432] [47 L1648-1654][r418] [47 L1658-1658][r423] · [Partial](../src/test/clubManagerSpanishPlayoffs.test.ts) — [Shared report](#evidence-d43-3)
- [ ] [X032.7](roadmap/december-index.txt#L940) Inspect extra-time rules · August [46 L1608-1611][r424] · [Partial](../src/lib/clubManagerSpanishPlayoffs.ts) — [Shared report](#evidence-d43-2)
- [ ] [X032.8](roadmap/december-index.txt#L941) Review shootout log · [Partial](../src/test/soccerOpeningCupKicks.test.tsx) — B417. The 2031 shootout checkpoint keeps the previous cup intact. Both archived and full saves keep the same replay and totals. See src/test/soccerCareerContinentalFinal.test.ts. B273. scripts/qa/soccerCareerReimsBrowser.mjs --2016 reloaded eight finals between both Troyes legs. B272. [Full report](roadmap/evidence.json#L126)

## News, inbox, media and promises

December [§16][r260] · [§18](roadmap/december-index.txt#L18)

August [31 · Fan / board / player sentiment][r261] · [53 · Media / headlines][r433] · [55 · Rivalry system][r434] · [100 · News engine](MASTER-BUILD-SPEC-2026-08.md#L2834) · [D31 · Club Manager inbox](MASTER-BUILD-SPEC-2026-08.md#L5221) · [D32 · Club Manager message consequences](MASTER-BUILD-SPEC-2026-08.md#L5241) · [D37 · Player morale system][r168] · [D41 · Media system](MASTER-BUILD-SPEC-2026-08.md#L5409) · [D42 · Poll system](MASTER-BUILD-SPEC-2026-08.md#L5430)

### D06 · Inbox

- [ ] [D06.1](roadmap/december-index.txt#L71) Group by storyline · August [D31 L5223-5229][r349]
- [ ] [D06.2](roadmap/december-index.txt#L72) Sort by expiry · August [D31 L5230-5233][r327]
- [ ] [D06.3](roadmap/december-index.txt#L73) Snooze until next decision
- [ ] [D06.4](roadmap/december-index.txt#L74) Compare replies and costs · August [D31 L5234-5237][r435]
- [ ] [D06.5](roadmap/december-index.txt#L75) Delegate categories
- [ ] [D06.6](roadmap/december-index.txt#L76) Read past promises · August [D32 L5249-5253][r335] [D37 L5337-5338][r393]

### D45 · News

- [ ] [D45.1][r436] Follow selected teams · August [101 L2865-2868][r437]
- [ ] [D45.2](roadmap/december-index.txt#L345) Mute rumor categories · August [53 L1796-1796][r438] [53 L1803-1803][r439] [D41 L5417-5421][r314] [D88 L6149-6154][r440]
- [ ] [D45.3](roadmap/december-index.txt#L346) Inspect original event · August [53 L1794-1795][r441] [53 L1800-1800][r169] [53 L1801-1802][r201] [53 L1805-1805][r442] [53 L1807-1813][r443] [59 L1947-1948][r352] [100 L2836-2842][r444] [100 L2844-2848][r445] [100 L2849-2853][r446] [D31 L5234-5237][r435] [D41 L5411-5416][r254] [D41 L5426][r447]
- [ ] [D45.4](roadmap/december-index.txt#L347) Read correction after deal collapses · August [53 L1796-1796][r438] [100 L2849-2853][r446] [D41 L5417-5421][r314]
- [ ] [D45.5](roadmap/december-index.txt#L348) Track a rivalry · August [13 L657-664][r448] [53 L1797-1799][r449] [55 L1847-1850][r223]
- [ ] [D45.6](roadmap/december-index.txt#L349) Read local and national reactions · August [31 L1219-1227][r308] [53 L1794-1795][r441] [53 L1797-1799][r449] [57 L1894-1895][r450] [58 L1928-1930][r451] [59 L1947-1948][r352] [59 L1949-1951][r174] [B L4339-4347][r323] [D41 L5422-5424][r202] [D87 L6136-6139][r452] [D88 L6149-6154][r440]

### X007 · Activity feed

Check — A muted story cannot hide an expiring required decision.

- [ ] [X007.1](roadmap/december-index.txt#L684) Mark read
- [ ] [X007.2](roadmap/december-index.txt#L685) Mark unread
- [ ] [X007.3](roadmap/december-index.txt#L686) Mute one thread
- [ ] [X007.4](roadmap/december-index.txt#L687) Watch a single deadline · August [140 L3583][r409]
- [ ] [X007.5](roadmap/december-index.txt#L688) Expand transaction terms
- [ ] [X007.6](roadmap/december-index.txt#L689) Jump to player
- [ ] [X007.7](roadmap/december-index.txt#L690) Hide spoilers
- [ ] [X007.8](roadmap/december-index.txt#L691) Summarize skipped weeks

## Website navigation and discovery

December [§2][r453] · [§26][r218]

August [8 · Country and region display](MASTER-BUILD-SPEC-2026-08.md#L405) · [10 · Global site layout / shared shell](MASTER-BUILD-SPEC-2026-08.md#L500) · [11 · Home page](MASTER-BUILD-SPEC-2026-08.md#L532) · [17 · Global game contract][r454] · [18 · Game help / question mark system](MASTER-BUILD-SPEC-2026-08.md#L800) · [93 · Home / game design system](MASTER-BUILD-SPEC-2026-08.md#L2690) · [116 · Football/soccer terminology](MASTER-BUILD-SPEC-2026-08.md#L3122) · [152 · Game discovery / recommendation engine](MASTER-BUILD-SPEC-2026-08.md#L3695) · [153 · Homepage personalization](MASTER-BUILD-SPEC-2026-08.md#L3715) · [D11 · Game Registry][r455] · [D15 · Game UI State Machine](MASTER-BUILD-SPEC-2026-08.md#L4862) · [D45 · Sports hubs](MASTER-BUILD-SPEC-2026-08.md#L5473) · [D59 · Game routing](MASTER-BUILD-SPEC-2026-08.md#L5705) · [D63 · Design system](MASTER-BUILD-SPEC-2026-08.md#L5781) · [D64 · Sports visual language](MASTER-BUILD-SPEC-2026-08.md#L5802) · [D65 · Iconography](MASTER-BUILD-SPEC-2026-08.md#L5820) · [D71 · Flag component](MASTER-BUILD-SPEC-2026-08.md#L5900) · [D124 · Platform search](MASTER-BUILD-SPEC-2026-08.md#L6715) · [D125 · Sport search](MASTER-BUILD-SPEC-2026-08.md#L6728)

### D02 · Find a game

- [ ] [D02.1](roadmap/december-index.txt#L43) Search by nickname or sport · August [11 L559-560][r456] [D124 L6717-6724][r457] [D125 L6730-6732][r458] [O L7591-7599][r459]
- [ ] [D02.2](roadmap/december-index.txt#L44) Filter by available time · August [1 L43-50][r460]
- [ ] [D02.3](roadmap/december-index.txt#L45) Filter solo or local group
- [ ] [D02.4](roadmap/december-index.txt#L46) Pin favorites · August [B L4320-4325][r55]
- [ ] [D02.5](roadmap/december-index.txt#L47) Hide completed daily challenges · August [138 L3542-3544][r461]
- [ ] [D02.6](roadmap/december-index.txt#L48) Randomize among unplayed games · August [152 L3704-3711][r462]

### D05 · Quick actions

- [ ] [D05.1][r463] Pin next match · August [D30 L5195-5200][r310]
- [ ] [D05.2](roadmap/december-index.txt#L65) Jump to deadline
- [ ] [D05.3](roadmap/december-index.txt#L66) Switch competition
- [ ] [D05.4](roadmap/december-index.txt#L67) Open recent players
- [ ] [D05.5](roadmap/december-index.txt#L68) Return to prior filter and scroll · August [11 L559-560][r456]
- [ ] [D05.6](roadmap/december-index.txt#L69) Search historical records · August [155 L3751-3757][r464] [D125 L6734-6735][r465]

### X001 · First visit

Check — Skipping preserves defaults and leaves help accessible.

- [ ] [X001.1](roadmap/december-index.txt#L624) Skip intro
- [ ] [X001.2](roadmap/december-index.txt#L625) Try a guest save · August [D134 L6868-6875][r57]
- [ ] [X001.3](roadmap/december-index.txt#L626) Choose theme
- [ ] [X001.4](roadmap/december-index.txt#L627) Set favorite sports · August [13 L611-619][r466] [152 L3697-3702][r467] [153 L3720-3726][r51] [D1 L4465-4476][r468] [D3 L4602-4611][r469]
- [ ] [X001.5](roadmap/december-index.txt#L628) Preview difficulty examples · August [106 L2981-2985][r470] [106 L2986-2990][r471] [D151 L7134-7142][r285]
- [ ] [X001.6](roadmap/december-index.txt#L629) Choose guided setup
- [ ] [X001.7](roadmap/december-index.txt#L630) Resume an interrupted tutorial
- [ ] [X001.8](roadmap/december-index.txt#L631) Replay one lesson

### X002 · Discover

Check — A zero-result screen preserves the query and offers one useful reset.

- [ ] [X002.1](roadmap/december-index.txt#L634) Search abbreviations · August [D124 L6717-6724][r457]
- [ ] [X002.2](roadmap/december-index.txt#L635) Exclude unavailable modes · August [D11 L4804-4811][r472]
- [ ] [X002.3](roadmap/december-index.txt#L636) Filter input type
- [ ] [X002.4](roadmap/december-index.txt#L637) Show recently updated games · August [11 L550-557][r473] [152 L3704-3711][r462] [D11 L4795-4802][r474]
- [ ] [X002.5](roadmap/december-index.txt#L638) Shuffle within a sport
- [ ] [X002.6](roadmap/december-index.txt#L639) Clear one filter
- [ ] [X002.7](roadmap/december-index.txt#L640) Undo a hidden game
- [ ] [X002.8](roadmap/december-index.txt#L641) Pin a row

## Mobile, accessibility and input

December [§26][r218] · [§28][r1]

August [95 · Mobile](MASTER-BUILD-SPEC-2026-08.md#L2732) · [96 · Accessibility](MASTER-BUILD-SPEC-2026-08.md#L2749) · [97 · Animation system](MASTER-BUILD-SPEC-2026-08.md#L2767) · [127 · Error handling][r475] · [D16 · Global Loading Experience](MASTER-BUILD-SPEC-2026-08.md#L4879) · [D17 · Global Error Experience](MASTER-BUILD-SPEC-2026-08.md#L4898) · [D51 · Accessibility acceptance](MASTER-BUILD-SPEC-2026-08.md#L5574) · [D67 · Match center mobile][r222] · [D68 · Club Manager mobile](MASTER-BUILD-SPEC-2026-08.md#L5856) · [D154 · Mobile first for games][r476] · [D155 · Accessibility first][r477]

### D83 · Controls

- [ ] [D83.1](roadmap/december-index.txt#L610) Remap shortcuts
- [ ] [D83.2](roadmap/december-index.txt#L611) Toggle sound separately · August [167 L4012-4014][r478]
- [ ] [D83.3][r479] Reduce motion · August [96 L2756-2757][r480] [96 L2763][r481] [159 L3815-3821][r40] [167 L4012-4014][r478] [B L4407-4413][r482] [D51 L5576-5580][r483] [D63 L5791-5798][r484] [D119 L6650-6657][r485] [D155 L7180][r486] [Q L7677-7683][r487]
- [ ] [D83.4](roadmap/december-index.txt#L613) Use high contrast · August [96 L2760-2761][r488] [159 L3815-3821][r40] [B L4407-4413][r482] [D63 L5791-5798][r484] [D66 L5836-5838][r489] [D155 L7180][r486]
- [ ] [D83.5][r490] Scale text · August [39 L1443][r491] [95 L2734-2738][r492] [159 L3815-3821][r40] [D51 L5581-5583][r493] [D63 L5783-5790][r494] [D66 L5832-5835][r495] [D68 L5858-5864][r496] [D155 L7180][r486]
- [ ] [D83.6](roadmap/december-index.txt#L615) Replace drag with menu · August [95 L2734-2738][r492] [159 L3815-3821][r40] [D68 L5858-5864][r496] [D154 L7169-7174][r497]

### X010 · Accessibility

Check — No essential cue depends solely on movement or sound.

- [ ] [X010.1](roadmap/december-index.txt#L714) Toggle dyslexia-friendly spacing
- [ ] [X010.2](roadmap/december-index.txt#L715) Disable flashing
- [ ] [X010.3](roadmap/december-index.txt#L716) Choose color-safe kits
- [ ] [X010.4](roadmap/december-index.txt#L717) Adjust commentary speed
- [ ] [X010.5](roadmap/december-index.txt#L718) Enable text event cues · August [96 L2756-2757][r480] [96 L2760-2761][r488]
- [ ] [X010.6](roadmap/december-index.txt#L719) Mute crowd
- [ ] [X010.7](roadmap/december-index.txt#L720) Test sound levels
- [ ] [X010.8](roadmap/december-index.txt#L721) Reset one preference

### X011 · Input

Check — Keyboard users can finish every roster task.

- [ ] [X011.1](roadmap/december-index.txt#L724) Inspect shortcuts · August [17 L777-781][r498] [96 L2751-2755][r499] [165 L3967-3972][r16] [167 L4000-4006][r500]
- [ ] [X011.2](roadmap/december-index.txt#L725) Disable single-key actions
- [ ] [X011.3](roadmap/december-index.txt#L726) Swap controller prompts where supported · August [82 L2472-2478][r501]
- [ ] [X011.4](roadmap/december-index.txt#L727) Adjust hold timing · August [D51 L5585][r502]
- [ ] [X011.5](roadmap/december-index.txt#L728) Cancel drag with Escape · [Partial](../src/test/clubLineupUndo.test.tsx) — [Shared report](#evidence-d23-1)
- [ ] [X011.6](roadmap/december-index.txt#L729) Move by menu · August [95 L2740-2744][r503] [D154 L7169-7174][r497] · [Partial](../src/test/clubLineupUndo.test.tsx) — [Shared report](#evidence-d23-1)
- [ ] [X011.7](roadmap/december-index.txt#L730) Undo lineup edit · [Partial](../src/components/club-manager/LineupUndo.tsx) — Batch 177 restores the saved XI after either selection button in Chromium and WebKit. Both buttons found all 3,928 valid elevens across the historical openings, with 195 Auto Pick and 183 Fresh XI repairs. See scripts/qa/clubManagerTacticsBrowser.mjs and scripts/qa/clubManagerEraCoverage.mjs. One Club Manager personnel edit can be reversed in Tactics. The original XI persisted after reload at phone and desktop sizes. Changing formation, career or match invalidates the edit. Check other roster editors.
- [ ] [X011.8](roadmap/december-index.txt#L731) Restore focus after popup · August [95 L2740-2744][r503] [96 L2751-2755][r499] [96 L2759][r504] [D51 L5576-5580][r483] · [Partial](../src/test/rulesKeyboard.test.tsx) — Wonderkid Factory and Idle Arena keep keyboard focus inside the first-visit rules. Escape, the close button and the play button return focus to How it works. The Soccer Career copy dialog restores focus on cancel. Continue the check across other games.

### X012 · System messages

Check — A repeated request creates one result.

- [ ] [X012.1](roadmap/december-index.txt#L734) See autosave status · August [0 L28-29][r505] [127 L3358-3360][r506] [128 L3368-3371][r62] [160 L3839-3843][r14] [D17 L4900-4904][r20] · [Partial](../src/test/aussieRulesSaveRecovery.test.tsx) — [Shared report](#evidence-x012-1)
- [ ] [X012.2](roadmap/december-index.txt#L735) Retry failed write · August [127 L3358-3360][r506] [160 L3839-3843][r14] [D17 L4900-4904][r20] [D17 L4906-4907][r507] [D51 L5581-5583][r493] [D156 L7186-7190][r508] · [Partial](../src/test/aussieRulesSaveRecovery.test.tsx) — [Shared report](#evidence-x012-1)
- [ ] [X012.3](roadmap/december-index.txt#L736) Copy anonymous error code · August [127 L3349-3351][r509] [127 L3362][r510] · [Local tests](../src/test/reportFailure.test.tsx) — Copy the error class and bundled script location from the recovery screen. If the browser blocks copying, select the code for manual copying. Report opens the existing form and sends nothing automatically. The admin queue distinguishes a general error class from an exact frame.
- [ ] [X012.4](roadmap/december-index.txt#L737) Dismiss success toast
- [ ] [X012.5](roadmap/december-index.txt#L738) Expand rules error · August [D51 L5581-5583][r493]
- [ ] [X012.6](roadmap/december-index.txt#L739) Reopen last notice
- [ ] [X012.7](roadmap/december-index.txt#L740) Review conflict versions · August [0 L28-29][r505] [4 L194-200][r5] [129 L3386-3390][r511] [160 L3849-3855][r512] [161 L3900-3903][r513]
- [ ] [X012.8](roadmap/december-index.txt#L741) Retry offline queue · August [15 L713-719][r514] [129 L3386-3390][r511] [129 L3392-3394][r515] [160 L3849-3855][r512] [D17 L4906-4907][r507]

## Profiles, comparison and data presentation

December [§7][r83] · [§26][r218]

August [13 · Profile system][r516] · [39 · Squad page][r361] · [D66 · Table design](MASTER-BUILD-SPEC-2026-08.md#L5830) · [D69 · Player profile component][r100] · [D70 · Team profile component](MASTER-BUILD-SPEC-2026-08.md#L5887)

### D07 · Tables

- [ ] [D07.1](roadmap/december-index.txt#L78) Pin player names · August [95 L2745][r517]
- [ ] [D07.2](roadmap/december-index.txt#L79) Sort by two fields · August [96 L2758][r518] [113 L3083-3086][r519]
- [ ] [D07.3](roadmap/december-index.txt#L80) Switch totals to rates
- [ ] [D07.4](roadmap/december-index.txt#L81) Set minimum sample
- [ ] [D07.5](roadmap/december-index.txt#L82) Save a custom view
- [ ] [D07.6](roadmap/december-index.txt#L83) Compare selected rows · August [95 L2745][r517] [96 L2758][r518]

### X004 · Player drawer

Check — Back restores the original minute and scroll position.

- [ ] [X004.1](roadmap/december-index.txt#L654) Open from commentary · August [D69 L5876-5883][r520]
- [ ] [X004.2](roadmap/december-index.txt#L655) Cycle teammates
- [ ] [X004.3](roadmap/december-index.txt#L656) Pin comparison
- [ ] [X004.4](roadmap/december-index.txt#L657) Flip comparison sides
- [ ] [X004.5](roadmap/december-index.txt#L658) Expand full name
- [ ] [X004.6](roadmap/december-index.txt#L659) Inspect data provenance · August [0 L24-27][r4] [6 L280-284][r521] [119 L3173-3177][r522] [171 L4084-4087][r523] [B L4309-4318][r524] [D79 L6024-6027][r275]
- [ ] [X004.7](roadmap/december-index.txt#L660) Copy sandbox player code
- [ ] [X004.8](roadmap/december-index.txt#L661) Return to event

### X005 · List tools

Check — Bulk action shows the actual number affected across pages.

- [ ] [X005.1](roadmap/december-index.txt#L664) Search without accents · August [113 L3083-3086][r519] [H L7417-7422][r525] · [Partial](../src/test/clubManagerFindPlayer.test.tsx) — [Shared report](#evidence-x005-1)
- [ ] [X005.2](roadmap/december-index.txt#L665) Filter multiple positions · August [6 L265-274][r526] [113 L3083-3086][r519] [D72 L5916-5920][r527] [H L7424-7431][r528]
- [ ] [X005.3](roadmap/december-index.txt#L666) Include loans · [Partial](../src/test/clubManagerFindPlayer.test.tsx) — [Shared report](#evidence-x005-1)
- [ ] [X005.4](roadmap/december-index.txt#L667) Exclude injured athletes
- [ ] [X005.5](roadmap/december-index.txt#L668) Hide unaffordable targets
- [ ] [X005.6](roadmap/december-index.txt#L669) Choose visible columns · August [39 L1421-1423][r529] [D66 L5832-5835][r495] [D67 L5852][r530]
- [ ] [X005.7](roadmap/december-index.txt#L670) Reset ordering
- [ ] [X005.8](roadmap/december-index.txt#L671) Select across pages

### X006 · Numbers

Check — A zero denominator renders unavailable, distinct from a real zero.

- [ ] [X006.1](roadmap/december-index.txt#L674) Choose per-90 or per-game
- [ ] [X006.2](roadmap/december-index.txt#L675) Toggle playoffs
- [ ] [X006.3](roadmap/december-index.txt#L676) Split home and away
- [ ] [X006.4](roadmap/december-index.txt#L677) View rolling form · August [39 L1431][r531] [39 L1435-1436][r109] [D23 L5006][r110] · [Partial](../src/components/club-manager/SquadScreen.tsx) — Club Manager can compare season averages and the most recent five rated appearances. The list reports sample sizes, keeps missing grades last and shows the form adjustment behind the match rating. Check equivalent filters in other sports. [Full report](roadmap/evidence.json#L41)
- [ ] [X006.5](roadmap/december-index.txt#L678) Remove garbage time where defined
- [ ] [X006.6](roadmap/december-index.txt#L679) Inspect denominator · August [39 L1431][r531]
- [ ] [X006.7](roadmap/december-index.txt#L680) Explain rounding
- [ ] [X006.8](roadmap/december-index.txt#L681) Export selected rows

## Latency, performance and rendering

December [§26][r218] · [§28][r1]

August [94 · Performance](MASTER-BUILD-SPEC-2026-08.md#L2713) · [126 · Performance acceptance][r532] · [D49 · Performance budget](MASTER-BUILD-SPEC-2026-08.md#L5537) · [D50 · Game engine code split](MASTER-BUILD-SPEC-2026-08.md#L5551)

### X118 · Performance

Check — A presentation downgrade cannot alter simulation results.

- [ ] [X118.1][r533] Choose low-effects mode · August [94 L2726-2728][r534]
- [ ] [X118.2](roadmap/december-index.txt#L1795) Turn off autoplay
- [ ] [X118.3](roadmap/december-index.txt#L1796) Set compact feed
- [ ] [X118.4](roadmap/december-index.txt#L1797) Limit visible history
- [ ] [X118.5][r535] Pause background sim
- [ ] [X118.6](roadmap/december-index.txt#L1799) Reduce crowd detail · August [94 L2726-2728][r534]
- [ ] [X118.7][r536] Load older records on demand
- [ ] [X118.8](roadmap/december-index.txt#L1801) Inspect sync progress

## Shared season clock, calendars and simulations

December [§4][r537] · [§5](roadmap/december-index.txt#L5) · [§10][r217] · [§16][r260]

August [4 · Development strategy: reusable engines][r538] · [6 · Shared data model (player, team, league, season, competition)][r539] · [91 · Cross-platform career pipeline](MASTER-BUILD-SPEC-2026-08.md#L2653) · [157 · Scheduling](MASTER-BUILD-SPEC-2026-08.md#L3780) · [166 · Definition of Done, Simulation][r540] · [D1 · Domain Model Overview][r541] · [D21 · World Simulation](MASTER-BUILD-SPEC-2026-08.md#L4959) · [D22 · Simulation Determinism](MASTER-BUILD-SPEC-2026-08.md#L4980) · [D23 · Match Simulation Model][r220] · [D24 · Event Probability Model][r221] · [D153 · Server time][r542]

### D04 · Control depth

- [ ] [D04.1](roadmap/december-index.txt#L57) Choose player or front office · August [D45 L5475-5480][r543]
- [ ] [D04.2](roadmap/december-index.txt#L58) Delegate routine tasks
- [ ] [D04.3](roadmap/december-index.txt#L59) Set stop conditions
- [ ] [D04.4](roadmap/december-index.txt#L60) Choose text or visual recap · August [A L4263-4270][r544]
- [ ] [D04.5](roadmap/december-index.txt#L61) Toggle hidden scouting
- [ ] [D04.6](roadmap/december-index.txt#L62) Change units and date format

### D08 · Calendar

- [ ] [D08.1](roadmap/december-index.txt#L85) View week or month · [Partial](../src/test/clubManagerSpanishCalendar.test.tsx) — B400. Replayed six earlier saves to date ten and reloaded all 16 browser cases. B399. Reopened 34 earlier saves, checked six browser runs and followed four dismissed managers to their next season. B398. Both browsers resumed 23 saves each, including a move from Chelsea to Arsenal before the first game. B397. [Full report](roadmap/evidence.json#L169)
- [ ] [D08.2](roadmap/december-index.txt#L86) Inspect travel load
- [ ] [D08.3](roadmap/december-index.txt#L87) Reserve rest days
- [ ] [D08.4](roadmap/december-index.txt#L88) Jump to transfer window · August [D135 L6896-6900][r133]
- [ ] [D08.5](roadmap/december-index.txt#L89) Sim to selected event · August [D21 L4961-4965][r131] [D135 L6890-6895][r59]
- [ ] [D08.6](roadmap/december-index.txt#L90) Cancel a queued advance / [X008.7](roadmap/december-index.txt#L700) Cancel advance

### X008 · Calendar controls

Check — Two same-day decisions are both surfaced in a stable order.

- [ ] [X008.1](roadmap/december-index.txt#L694) Jump to today
- [ ] [X008.2](roadmap/december-index.txt#L695) Skip to next start
- [ ] [X008.3](roadmap/december-index.txt#L696) Stop on injury
- [ ] [X008.4](roadmap/december-index.txt#L697) Stop on rival bid · [Partial](../src/lib/clubManagerCalendar.ts) — Fast-forward pauses once on the requested buyer response. A rival bid can arrive before that reply. The match report still opens, and Home leads to Sell to review the outcome. Automatic rival bids and the calendars of other sports need separate review.
- [ ] [X008.5](roadmap/december-index.txt#L698) Stop on record chance
- [ ] [X008.6](roadmap/december-index.txt#L699) Preview skipped events
- [ ] [X008.8](roadmap/december-index.txt#L701) Resume after review

Shared decisions · X008.7 → D08.6

## Front office, trade finder and draft

December [§12][r259] · [§14][r175] · [§15][r176]

August [58 · Draft night presentation](MASTER-BUILD-SPEC-2026-08.md#L1910) · [59 · Front office engine, universal][r545] · [69 · Universal draft engine][r546] · [141 · New game idea: Trade Machine](MASTER-BUILD-SPEC-2026-08.md#L3587) · [142 · New game idea: Draft Steal](MASTER-BUILD-SPEC-2026-08.md#L3601) · [D101 · Universal draft engine UI][r547]

### D30 · Draft board

- [ ] [D30.1](roadmap/december-index.txt#L239) Rank by tier · August [58 L1924-1927][r374] [60 L1965-1966][r376] [142 L3603-3605][r377]
- [ ] [D30.2](roadmap/december-index.txt#L240) Flag medical uncertainty
- [ ] [D30.3](roadmap/december-index.txt#L241) Compare combine with film · August [58 L1924-1927][r374] [145 L3634-3641][r548]
- [ ] [D30.4](roadmap/december-index.txt#L242) Run mock draft
- [ ] [D30.5](roadmap/december-index.txt#L243) Estimate availability
- [ ] [D30.6](roadmap/december-index.txt#L244) Queue fallback picks · August [59 L1941-1942][r549]

### D31 · Draft night

- [ ] [D31.1](roadmap/december-index.txt#L246) Trade up or down · August [3 L141-145][r550] [59 L1941-1942][r549] [61 L1981][r551]
- [ ] [D31.2](roadmap/december-index.txt#L247) Shop current pick · August [61 L1981][r551]
- [ ] [D31.3](roadmap/december-index.txt#L248) Pause on target selection · August [58 L1920-1923][r552] [58 L1932-1932][r553]
- [ ] [D31.4](roadmap/december-index.txt#L249) Select best fit · August [58 L1920-1923][r552] [60 L1965-1966][r376] [61 L1981][r551] [62 L2008][r554] [63 L2022][r555]
- [ ] [D31.5](roadmap/december-index.txt#L250) Delegate later rounds · August [58 L1928-1930][r451]
- [ ] [D31.6](roadmap/december-index.txt#L251) Review class after three seasons · August [61 L1981][r551]

### D32 · Trade finder

- [ ] [D32.1][r556] Shop a player or package · August [59 L1941-1942][r549] [61 L1989][r557] [141 L3589-3593][r405] [D34 L5272-5277][r385] · [Partial](../scripts/qa/clubManagerBuyerBrowser.mjs) — Shop one listed player each transfer week. A £14.6m offer for Keane Lewis-Potter in the browser test left £11.7m after a sell-on clause, with the balance and roster retained after reload. [Full report](roadmap/evidence.json#L145)
- [ ] [D32.2][r558] Ask what a target costs · August [61 L1989][r557] · [Partial](../src/lib/clubManager.ts) — In Club Manager the transfer approach quotes a selling fee, a rivalry floor for protected transfers and expected wage pressure. The sale finder gives the reverse view for a listed player. A promoted club now appears in the current selling league. The manager audit checks purchase price, payroll and ownership against the reloaded save in all four editions. Asking about a complete trade package across other sports remains open.
- [ ] [D32.3][r559] Lock protected assets · August [61 L1989][r557]
- [ ] [D32.4][r560] Require a position back · August [61 L1989][r557]
- [ ] [D32.5][r561] Compare legal packages · August [59 L1941-1942][r549] [60 L1963-1963][r562] [61 L1989][r557] [141 L3589-3593][r405] · [Partial](../src/test/clubManagerBuyerFinder.test.tsx) — Compare three asking prices at the same club. See interest, sell-on deductions and net fees with or without a summer buyback. Refused fees identify a clause or budget limit. Recheck the option, player registration and terms on acceptance. Multi-asset trades and draft rights remain open.
- [ ] [D32.6][r563] Save a search alert · August [D126 L6741-6748][r564]

### D33 · Trade desk

- [ ] [D33.1][r565] Include eligible bench players
- [ ] [D33.2](roadmap/december-index.txt#L261) Include picks where permitted · August [59 L1941-1942][r549] [141 L3594-3595][r566]
- [ ] [D33.3](roadmap/december-index.txt#L262) Route a third team · August [60 L1963-1963][r562]
- [ ] [D33.4](roadmap/december-index.txt#L263) Set protections · August [141 L3594-3595][r566]
- [ ] [D33.5][r567] Request a counter · August [D31 L5230-5233][r327] [D33 L5259-5264][r188]
- [ ] [D33.6](roadmap/december-index.txt#L265) Withdraw before acceptance

## Basketball careers and front offices

December [§22](roadmap/december-index.txt#L22)

August [60 · NBA Front Office](MASTER-BUILD-SPEC-2026-08.md#L1957) · [64 · WNBA expansion](MASTER-BUILD-SPEC-2026-08.md#L2031) · [84 · Basketball arcade][r568] · [D96 · NBA career interactive loop](MASTER-BUILD-SPEC-2026-08.md#L6260) · [D100 · WNBA career](MASTER-BUILD-SPEC-2026-08.md#L6337)

### D49 · Rotation

- [ ] [D49.1](roadmap/december-index.txt#L372) Allocate minutes by quarter · August [60 L1967-1968][r128]
- [ ] [D49.2](roadmap/december-index.txt#L373) Stagger stars / [X038.6](roadmap/december-index.txt#L999) Stagger playmakers · August [60 L1967-1968][r128]
- [ ] [D49.3](roadmap/december-index.txt#L374) Choose closing five · August [60 L1967-1968][r128]
- [ ] [D49.4](roadmap/december-index.txt#L375) Set switch coverage
- [ ] [D49.5](roadmap/december-index.txt#L376) Assign shot priorities
- [ ] [D49.6](roadmap/december-index.txt#L377) Review five-player net ratings · August [60 L1971-1971][r569]

### D50 · Front office

- [ ] [D50.1](roadmap/december-index.txt#L379) Inspect salary matching · August [60 L1959-1961][r404] [60 L1963-1963][r562]
- [ ] [D50.2](roadmap/december-index.txt#L380) Forecast tax cost · August [60 L1959-1961][r404]
- [ ] [D50.3](roadmap/december-index.txt#L381) Use permitted exceptions · August [60 L1959-1961][r404]
- [ ] [D50.4](roadmap/december-index.txt#L382) Protect a future pick · August [60 L1963-1963][r562]
- [ ] [D50.5](roadmap/december-index.txt#L383) Choose option decisions · August [60 L1962-1962][r400]
- [ ] [D50.6](roadmap/december-index.txt#L384) Track draft lottery odds · August [60 L1965-1966][r376]

### X035 · Shot profile

Check — Map totals reconcile with field-goal attempts.

- [ ] [X035.1](roadmap/december-index.txt#L964) Inspect rim attempts
- [ ] [X035.2](roadmap/december-index.txt#L965) Compare midrange zones
- [ ] [X035.3](roadmap/december-index.txt#L966) View corner threes
- [ ] [X035.4](roadmap/december-index.txt#L967) Separate pull-ups · August [D96 L6271-6275][r570]
- [ ] [X035.5](roadmap/december-index.txt#L968) Separate catch-and-shoot
- [ ] [X035.6](roadmap/december-index.txt#L969) Filter contested looks
- [ ] [X035.7](roadmap/december-index.txt#L970) Track assisted makes · August [60 L1971-1971][r569]
- [ ] [X035.8](roadmap/december-index.txt#L971) Inspect late-clock misses

### X036 · Offense

Check — A four-out lineup creates a measurable spacing tradeoff.

- [ ] [X036.1](roadmap/december-index.txt#L974) Call high screen · August [D96 L6271-6275][r570]
- [ ] [X036.2](roadmap/december-index.txt#L975) Choose roll or pop · August [D96 L6271-6275][r570]
- [ ] [X036.3](roadmap/december-index.txt#L976) Use handoff
- [ ] [X036.4](roadmap/december-index.txt#L977) Request isolation
- [ ] [X036.5](roadmap/december-index.txt#L978) Run off-ball curl
- [ ] [X036.6](roadmap/december-index.txt#L979) Set transition pace
- [ ] [X036.7](roadmap/december-index.txt#L980) Set crash priority
- [ ] [X036.8](roadmap/december-index.txt#L981) Pick final-shot option

### X037 · Defense

Check — A defensive adjustment changes both coverage and available shots.

- [ ] [X037.1](roadmap/december-index.txt#L984) Switch screens · August [D96 L6271-6275][r570]
- [ ] [X037.2](roadmap/december-index.txt#L985) Drop the big
- [ ] [X037.3](roadmap/december-index.txt#L986) Hedge and recover
- [ ] [X037.4](roadmap/december-index.txt#L987) Trap ball handler
- [ ] [X037.5](roadmap/december-index.txt#L988) Deny catch
- [ ] [X037.6](roadmap/december-index.txt#L989) Help from weak side
- [ ] [X037.7](roadmap/december-index.txt#L990) Choose zone
- [ ] [X037.8](roadmap/december-index.txt#L991) Protect fouling starter

### X038 · Rotation detail

Check — Team minutes equal five times elapsed game minutes including overtime.

- [ ] [X038.1](roadmap/december-index.txt#L994) Set stint length · August [60 L1967-1968][r128]
- [ ] [X038.2](roadmap/december-index.txt#L995) Save small-ball unit
- [ ] [X038.3](roadmap/december-index.txt#L996) Choose inbounder
- [ ] [X038.4](roadmap/december-index.txt#L997) Select foul shooter when rules allow
- [ ] [X038.5](roadmap/december-index.txt#L998) Set foul trouble threshold
- [ ] [X038.7](roadmap/december-index.txt#L1000) Plan overtime group · August [60 L1967-1968][r128]
- [ ] [X038.8](roadmap/december-index.txt#L1001) Set reserve blowout minutes · August [60 L1967-1968][r128]

Shared decisions · X038.6 → D49.2

### X039 · Management

Check — Releasing a hold updates spending room and lost rights together.

- [ ] [X039.1](roadmap/december-index.txt#L1004) Inspect cap holds · August [60 L1959-1961][r404] [60 L1964-1964][r398]
- [ ] [X039.2](roadmap/december-index.txt#L1005) Review restricted bids · August [60 L1964-1964][r398]
- [ ] [X039.3](roadmap/december-index.txt#L1006) Match offer sheet · August [60 L1964-1964][r398]
- [ ] [X039.4](roadmap/december-index.txt#L1007) Renounce eligible rights · August [60 L1959-1961][r404] [60 L1964-1964][r398]
- [ ] [X039.5](roadmap/december-index.txt#L1008) Choose rookie option · August [60 L1962-1962][r400]
- [ ] [X039.6](roadmap/december-index.txt#L1009) Inspect pick swaps · August [60 L1963-1963][r562]
- [ ] [X039.7](roadmap/december-index.txt#L1010) Review trade restrictions · August [60 L1963-1963][r562]
- [ ] [X039.8](roadmap/december-index.txt#L1011) Track two-way availability

### X040 · League customization

Check — Expansion preserves each protected player and future pick once.

- [ ] [X040.1](roadmap/december-index.txt#L1014) Choose fantasy draft · August [69 L2163-2171][r571]
- [ ] [X040.2](roadmap/december-index.txt#L1015) Seed lottery · August [60 L1965-1966][r376]
- [ ] [X040.3](roadmap/december-index.txt#L1016) Rebrand club
- [ ] [X040.4](roadmap/december-index.txt#L1017) Design arena floor
- [ ] [X040.5](roadmap/december-index.txt#L1018) Retire jersey
- [ ] [X040.6](roadmap/december-index.txt#L1019) Vote on rule changes
- [ ] [X040.7](roadmap/december-index.txt#L1020) Run expansion protection
- [ ] [X040.8](roadmap/december-index.txt#L1021) Schedule showcase weekend

### X041 · Street play

Check — Scoring and possession reflect the displayed house rules.

- [ ] [X041.1](roadmap/december-index.txt#L1024) Create one-on-one
- [ ] [X041.2](roadmap/december-index.txt#L1025) Choose three-on-three
- [ ] [X041.3](roadmap/december-index.txt#L1026) Set winner possession
- [ ] [X041.4](roadmap/december-index.txt#L1027) Set win-by-two
- [ ] [X041.5](roadmap/december-index.txt#L1028) Use half court
- [ ] [X041.6](roadmap/december-index.txt#L1029) Choose check-ball rule
- [ ] [X041.7](roadmap/december-index.txt#L1030) Pick captains
- [ ] [X041.8](roadmap/december-index.txt#L1031) Run king-of-court ladder

## Professional football careers and front offices

December [§20](roadmap/december-index.txt#L20)

August [61 · NFL Front Office](MASTER-BUILD-SPEC-2026-08.md#L1977) · [85 · Football arcade][r572] · [D97 · NFL career interactive loop](MASTER-BUILD-SPEC-2026-08.md#L6279)

### D51 · Roster

- [ ] [D51.1](roadmap/december-index.txt#L386) Build special teams depth · August [61 L1985][r573]
- [ ] [D51.2](roadmap/december-index.txt#L387) Choose practice squad · August [61 L1985][r573]
- [ ] [D51.3](roadmap/december-index.txt#L388) Review bonus allocation · August [61 L1979-1980][r574]
- [ ] [D51.4](roadmap/december-index.txt#L389) Restructure eligible deals · August [61 L1979-1980][r574]
- [ ] [D51.5](roadmap/december-index.txt#L390) Project dead money · August [61 L1979-1980][r574]
- [ ] [D51.6](roadmap/december-index.txt#L391) Compare positional spending · August [61 L1979-1980][r574]

### D52 · Sideline

- [ ] [D52.1](roadmap/december-index.txt#L393) Script opening drive
- [ ] [D52.2](roadmap/december-index.txt#L394) Select personnel
- [ ] [D52.3](roadmap/december-index.txt#L395) Adjust protection
- [ ] [D52.4](roadmap/december-index.txt#L396) Set fourth-down approach
- [ ] [D52.5](roadmap/december-index.txt#L397) Manage two-minute clock
- [ ] [D52.6](roadmap/december-index.txt#L398) Review yards by coverage

### X042 · Playbook

Check — Play clock continues according to the active rules.

- [ ] [X042.1](roadmap/december-index.txt#L1034) Favorite a play
- [ ] [X042.2](roadmap/december-index.txt#L1035) Build opening script
- [ ] [X042.3](roadmap/december-index.txt#L1036) Assign audibles
- [ ] [X042.4](roadmap/december-index.txt#L1037) Set hot route · August [D97 L6281-6285][r575]
- [ ] [X042.5](roadmap/december-index.txt#L1038) Shift formation
- [ ] [X042.6](roadmap/december-index.txt#L1039) Motion receiver
- [ ] [X042.7](roadmap/december-index.txt#L1040) Choose cadence
- [ ] [X042.8](roadmap/december-index.txt#L1041) Flip run direction

### X043 · Protection

Check — Extra protection reduces eligible routes.

- [ ] [X043.1](roadmap/december-index.txt#L1044) Slide left
- [ ] [X043.2](roadmap/december-index.txt#L1045) Slide right
- [ ] [X043.3](roadmap/december-index.txt#L1046) Identify pressure threat · August [D97 L6281-6285][r575]
- [ ] [X043.4](roadmap/december-index.txt#L1047) Assign back to block
- [ ] [X043.5](roadmap/december-index.txt#L1048) Keep tight end in
- [ ] [X043.6](roadmap/december-index.txt#L1049) Double an edge
- [ ] [X043.7](roadmap/december-index.txt#L1050) Set quick outlet
- [ ] [X043.8](roadmap/december-index.txt#L1051) Change snap timing

### X044 · Defense

Check — Coverage diagram identifies every responsibility.

- [ ] [X044.1](roadmap/december-index.txt#L1054) Set man or zone
- [ ] [X044.2](roadmap/december-index.txt#L1055) Disguise shell
- [ ] [X044.3](roadmap/december-index.txt#L1056) Choose press depth · August [D97 L6286-6287][r576]
- [ ] [X044.4](roadmap/december-index.txt#L1057) Assign spy
- [ ] [X044.5](roadmap/december-index.txt#L1058) Contain mobile QB
- [ ] [X044.6](roadmap/december-index.txt#L1059) Shift front
- [ ] [X044.7](roadmap/december-index.txt#L1060) User-select blitz lane
- [ ] [X044.8](roadmap/december-index.txt#L1061) Set goal-line package

### X045 · Special teams

Check — Blocked kicks and return touchdowns reconcile with play history.

- [ ] [X045.1](roadmap/december-index.txt#L1064) Select long kicker
- [ ] [X045.2](roadmap/december-index.txt#L1065) Select short kicker
- [ ] [X045.3](roadmap/december-index.txt#L1066) Choose returner
- [ ] [X045.4](roadmap/december-index.txt#L1067) Call fair catch
- [ ] [X045.5](roadmap/december-index.txt#L1068) Aim punt · August [85 L2546-2549][r577] [D97 L6286-6287][r576]
- [ ] [X045.6](roadmap/december-index.txt#L1069) Attempt onside kick
- [ ] [X045.7](roadmap/december-index.txt#L1070) Fake a punt
- [ ] [X045.8](roadmap/december-index.txt#L1071) Set return blocking

### X046 · Clock management

Check — Final play and untimed down respect the rules edition.

- [ ] [X046.1](roadmap/december-index.txt#L1074) Hurry up
- [ ] [X046.2](roadmap/december-index.txt#L1075) Drain clock
- [ ] [X046.3](roadmap/december-index.txt#L1076) Spike
- [ ] [X046.4](roadmap/december-index.txt#L1077) Kneel
- [ ] [X046.5](roadmap/december-index.txt#L1078) Use timeout
- [ ] [X046.6](roadmap/december-index.txt#L1079) Decline penalty
- [ ] [X046.7](roadmap/december-index.txt#L1080) Review runoff decision
- [ ] [X046.8](roadmap/december-index.txt#L1081) Choose overtime possession

### X047 · Personnel

Check — An injury updates every affected sub-package.

- [ ] [X047.1](roadmap/december-index.txt#L1084) Assign slot receiver · August [61 L1985][r573]
- [ ] [X047.2](roadmap/december-index.txt#L1085) Set receiving back · August [61 L1985][r573]
- [ ] [X047.3](roadmap/december-index.txt#L1086) Choose goal-line back · August [61 L1985][r573]
- [ ] [X047.4](roadmap/december-index.txt#L1087) Rotate rush ends · August [61 L1985][r573]
- [ ] [X047.5](roadmap/december-index.txt#L1088) Set slot corner · August [61 L1985][r573]
- [ ] [X047.6](roadmap/december-index.txt#L1089) Choose long snapper · August [61 L1985][r573]
- [ ] [X047.7](roadmap/december-index.txt#L1090) Designate backup returner · August [61 L1985][r573]
- [ ] [X047.8](roadmap/december-index.txt#L1091) Pick emergency quarterback · August [61 L1985][r573]

### X048 · Contract desk

Check — A restructured deal preserves owed amounts unless renegotiated.

- [ ] [X048.1](roadmap/december-index.txt#L1094) Inspect signing bonus · August [61 L1986][r402]
- [ ] [X048.2](roadmap/december-index.txt#L1095) Compare cap by year · August [61 L1979-1980][r574]
- [ ] [X048.3](roadmap/december-index.txt#L1096) Preview release timing · August [61 L1986][r402]
- [ ] [X048.4](roadmap/december-index.txt#L1097) Review rollover room · August [61 L1979-1980][r574]
- [ ] [X048.5](roadmap/december-index.txt#L1098) Choose eligible tag · August [61 L1984][r578]
- [ ] [X048.6](roadmap/december-index.txt#L1099) Set tender · August [61 L1982][r397]
- [ ] [X048.7](roadmap/december-index.txt#L1100) Track guarantees vesting · August [61 L1986][r402] [D97 L6293-6296][r170]
- [ ] [X048.8](roadmap/december-index.txt#L1101) Review compensatory projection · August [61 L1982][r397]

### X049 · Draft combine

Check — Scouting reduces uncertainty without editing underlying talent.

- [ ] [X049.1](roadmap/december-index.txt#L1104) Inspect sprint split · August [61 L1987-1988][r338]
- [ ] [X049.2](roadmap/december-index.txt#L1105) Watch agility results · August [61 L1987-1988][r338]
- [ ] [X049.3](roadmap/december-index.txt#L1106) Check measurements · August [61 L1987-1988][r338]
- [ ] [X049.4](roadmap/december-index.txt#L1107) Compare positional rank · August [61 L1981][r551]
- [ ] [X049.5](roadmap/december-index.txt#L1108) Schedule private visit
- [ ] [X049.6](roadmap/december-index.txt#L1109) Ask interview question
- [ ] [X049.7](roadmap/december-index.txt#L1110) Flag scheme mismatch
- [ ] [X049.8](roadmap/december-index.txt#L1111) Track projection movement · August [D97 L6289-6292][r579]

## College football and recruiting

December [§21](roadmap/december-index.txt#L21)

August [57 · College Football Dynasty 2.0](MASTER-BUILD-SPEC-2026-08.md#L1877) · [D91 · College dynasty atmosphere](MASTER-BUILD-SPEC-2026-08.md#L6191) · [D92 · College recruiting](MASTER-BUILD-SPEC-2026-08.md#L6206) · [D93 · CFB custom schedule](MASTER-BUILD-SPEC-2026-08.md#L6226) · [D94 · College TV rights](MASTER-BUILD-SPEC-2026-08.md#L6239) · [D95 · Academic system](MASTER-BUILD-SPEC-2026-08.md#L6252)

### D53 · Recruiting

- [ ] [D53.1](roadmap/december-index.txt#L400) Build regional pipelines · August [57 L1881-1882][r580] [D92 L6208-6214][r581]
- [ ] [D53.2](roadmap/december-index.txt#L401) Allocate contact hours · August [57 L1881-1882][r580]
- [ ] [D53.3](roadmap/december-index.txt#L402) Discover dealbreakers · August [57 L1881-1882][r580] [D92 L6208-6214][r581]
- [ ] [D53.4](roadmap/december-index.txt#L403) Pair complementary visits · August [57 L1881-1882][r580]
- [ ] [D53.5](roadmap/december-index.txt#L404) Offer scholarships · August [57 L1887-1887][r582]
- [ ] [D53.6](roadmap/december-index.txt#L405) Monitor a commitment flip · August [57 L1881-1882][r580]

### D54 · Campus

- [ ] [D54.1](roadmap/december-index.txt#L407) Balance study and training · August [57 L1885-1886][r583] [D95 L6254-6256][r584]
- [ ] [D54.2](roadmap/december-index.txt#L408) Check eligibility · August [57 L1885-1886][r583] [D95 L6254-6256][r584]
- [ ] [D54.3](roadmap/december-index.txt#L409) Track redshirt appearances · August [57 L1885-1886][r583]
- [ ] [D54.4](roadmap/december-index.txt#L410) Discuss transfer interest · August [57 L1884-1884][r585]
- [ ] [D54.5](roadmap/december-index.txt#L411) Recruit from the portal · August [57 L1884-1884][r585]
- [ ] [D54.6](roadmap/december-index.txt#L412) Follow graduates into a draft world · August [58 L1912-1918][r207] [D97 L6289-6292][r579]

### X050 · High school pathway

Check — A low-ranked start has a path through playing time.

- [ ] [X050.1](roadmap/december-index.txt#L1114) Pick hometown
- [ ] [X050.2](roadmap/december-index.txt#L1115) Choose school level
- [ ] [X050.3](roadmap/december-index.txt#L1116) Select recruiting target
- [ ] [X050.4](roadmap/december-index.txt#L1117) Play key drives · August [D97 L6289-6292][r579]
- [ ] [X050.5](roadmap/december-index.txt#L1118) Build highlight reel
- [ ] [X050.6](roadmap/december-index.txt#L1119) Attend camp
- [ ] [X050.7](roadmap/december-index.txt#L1120) Compare early offers · August [D97 L6289-6292][r579]
- [ ] [X050.8](roadmap/december-index.txt#L1121) Choose signing day announcement

### X051 · College weekly budget

Check — A missed threshold shows the actual rule and next opportunity.

- [ ] [X051.1](roadmap/december-index.txt#L1124) Study for exams · August [57 L1885-1886][r583]
- [ ] [X051.2](roadmap/december-index.txt#L1125) Meet tutor · August [57 L1885-1886][r583] [D95 L6254-6256][r584]
- [ ] [X051.3](roadmap/december-index.txt#L1126) Attend film room
- [ ] [X051.4](roadmap/december-index.txt#L1127) Build campus profile
- [ ] [X051.5](roadmap/december-index.txt#L1128) Join community appearance
- [ ] [X051.6](roadmap/december-index.txt#L1129) Reserve recovery
- [ ] [X051.7](roadmap/december-index.txt#L1130) Review eligibility warning · August [57 L1885-1886][r583] [D95 L6254-6256][r584]
- [ ] [X051.8](roadmap/december-index.txt#L1131) Apply for early graduation

### X052 · Recruiting board

Check — A withdrawn offer correctly releases only its own allocation.

- [ ] [X052.1](roadmap/december-index.txt#L1134) Filter uncommitted athletes · August [57 L1881-1882][r580] [D92 L6218-6222][r586]
- [ ] [X052.2](roadmap/december-index.txt#L1135) Compare family priorities · August [D92 L6208-6214][r581]
- [ ] [X052.3](roadmap/december-index.txt#L1136) Send staff visit · August [3 L141-145][r550] [57 L1881-1882][r580]
- [ ] [X052.4](roadmap/december-index.txt#L1137) Pitch playing time · August [57 L1881-1882][r580]
- [ ] [X052.5](roadmap/december-index.txt#L1138) Withdraw pitch
- [ ] [X052.6](roadmap/december-index.txt#L1139) Schedule rivalry weekend · August [57 L1891-1892][r225] [D91 L6193-6197][r587]
- [ ] [X052.7](roadmap/december-index.txt#L1140) Track scholarship count · August [57 L1887-1887][r582]
- [ ] [X052.8](roadmap/december-index.txt#L1141) Read commitment risk

### X053 · Dynasty

Check — Generated schedules avoid duplicate and impossible fixtures.

- [ ] [X053.1](roadmap/december-index.txt#L1144) Choose coordinator start · August [57 L1896-1897][r127]
- [ ] [X053.2](roadmap/december-index.txt#L1145) Track coaching tree · August [57 L1896-1897][r127]
- [ ] [X053.3](roadmap/december-index.txt#L1146) Protect rivalry week · August [57 L1888-1890][r588] [57 L1891-1892][r225] [57 L1899-1904][r226] [D91 L6193-6197][r587] [D93 L6228-6233][r589]
- [ ] [X053.4](roadmap/december-index.txt#L1147) Realign conferences · August [57 L1888-1890][r588]
- [ ] [X053.5](roadmap/december-index.txt#L1148) Edit nonconference slate · August [57 L1888-1890][r588] [D93 L6228-6233][r589]
- [ ] [X053.6](roadmap/december-index.txt#L1149) Inspect playoff seeding · August [57 L1888-1890][r588]
- [ ] [X053.7](roadmap/december-index.txt#L1150) Manage signing periods · August [57 L1881-1882][r580]
- [ ] [X053.8](roadmap/december-index.txt#L1151) Handle players leaving early · August [57 L1884-1884][r585]

## Baseball careers and front offices

December [§23](roadmap/december-index.txt#L23)

August [62 · MLB Front Office](MASTER-BUILD-SPEC-2026-08.md#L1996) · [86 · Baseball arcade][r590] · [D98 · MLB career interactive loop](MASTER-BUILD-SPEC-2026-08.md#L6300)

### D55 · Farm system

- [ ] [D55.1](roadmap/december-index.txt#L414) Assign minor league level · August [62 L2000-2001][r591] [D98 L6308-6311][r592]
- [ ] [D55.2](roadmap/december-index.txt#L415) Track service time · August [62 L2000-2001][r591] [D98 L6308-6311][r592]
- [ ] [D55.3](roadmap/december-index.txt#L416) Review option eligibility · August [62 L2000-2001][r591]
- [ ] [D55.4](roadmap/december-index.txt#L417) Promote a prospect · August [62 L2000-2001][r591]
- [ ] [D55.5](roadmap/december-index.txt#L418) Manage arbitration cases · August [62 L2004-2005][r593] [D98 L6312-6314][r203]
- [ ] [D55.6](roadmap/december-index.txt#L419) Compare platoon splits

### D56 · Dugout

- [ ] [D56.1](roadmap/december-index.txt#L421) Set rotation order · August [62 L2002-2003][r594]
- [ ] [D56.2](roadmap/december-index.txt#L422) Manage bullpen rest · August [62 L2002-2003][r594]
- [ ] [D56.3](roadmap/december-index.txt#L423) Choose pinch hitter
- [ ] [D56.4](roadmap/december-index.txt#L424) Call a steal
- [ ] [D56.5](roadmap/december-index.txt#L425) Shift coverage within rules
- [ ] [D56.6](roadmap/december-index.txt#L426) Inspect pitch locations

### X054 · Pitching

Check — A warming reliever is distinct from a rested one.

- [ ] [X054.1](roadmap/december-index.txt#L1154) Choose repertoire
- [ ] [X054.2](roadmap/december-index.txt#L1155) Target quadrant · August [D98 L6302-6306][r595]
- [ ] [X054.3](roadmap/december-index.txt#L1156) Call pitchout
- [ ] [X054.4](roadmap/december-index.txt#L1157) Request mound visit
- [ ] [X054.5](roadmap/december-index.txt#L1158) Warm reliever
- [ ] [X054.6](roadmap/december-index.txt#L1159) Monitor pitch count
- [ ] [X054.7](roadmap/december-index.txt#L1160) Set opener
- [ ] [X054.8](roadmap/december-index.txt#L1161) Plan intentional walk

### X055 · Batting

Check — Sacrifices and walks use the correct statistical denominators.

- [ ] [X055.1](roadmap/december-index.txt#L1164) Choose contact swing · August [D98 L6302-6306][r595]
- [ ] [X055.2](roadmap/december-index.txt#L1165) Choose power swing
- [ ] [X055.3](roadmap/december-index.txt#L1166) Take pitch
- [ ] [X055.4](roadmap/december-index.txt#L1167) Bunt for hit
- [ ] [X055.5](roadmap/december-index.txt#L1168) Call sacrifice
- [ ] [X055.6](roadmap/december-index.txt#L1169) Send runner
- [ ] [X055.7](roadmap/december-index.txt#L1170) Tag up · August [D98 L6302-6306][r595]
- [ ] [X055.8](roadmap/december-index.txt#L1171) Challenge close play

### X056 · Fielding

Check — A charged error and earned-run calculation share the same play.

- [ ] [X056.1](roadmap/december-index.txt#L1174) Set depth
- [ ] [X056.2](roadmap/december-index.txt#L1175) Guard lines
- [ ] [X056.3](roadmap/december-index.txt#L1176) Hold runner
- [ ] [X056.4](roadmap/december-index.txt#L1177) Select cutoff
- [ ] [X056.5](roadmap/december-index.txt#L1178) Choose throw target · August [D98 L6302-6306][r595]
- [ ] [X056.6](roadmap/december-index.txt#L1179) Attempt double play
- [ ] [X056.7](roadmap/december-index.txt#L1180) Replace for defense
- [ ] [X056.8](roadmap/december-index.txt#L1181) Inspect fielding error

### X057 · Franchise

Check — A promotion cannot duplicate the same athlete at two levels.

- [ ] [X057.1](roadmap/december-index.txt#L1184) Review protected roster · August [62 L2000-2001][r591]
- [ ] [X057.2](roadmap/december-index.txt#L1185) Manage waiver claim · August [62 L2000-2001][r591]
- [ ] [X057.3](roadmap/december-index.txt#L1186) Select call-ups · August [62 L2000-2001][r591] [62 L2009][r408] [D98 L6308-6311][r592]
- [ ] [X057.4](roadmap/december-index.txt#L1187) Track draft signing pool · August [62 L2008][r554] [D98 L6308-6311][r592]
- [ ] [X057.5](roadmap/december-index.txt#L1188) Inspect service clock · August [62 L2000-2001][r591] [62 L2004-2005][r593]
- [ ] [X057.6](roadmap/december-index.txt#L1189) Tender contract · August [62 L2004-2005][r593] [D98 L6312-6314][r203]
- [ ] [X057.7](roadmap/december-index.txt#L1190) Review winter meetings · August [62 L2006-2007][r399]
- [ ] [X057.8](roadmap/december-index.txt#L1191) Set postseason roster · August [62 L2010][r596]

### X058 · Ballpark

Check — Validate fair territory before accepting competitive results.

- [ ] [X058.1](roadmap/december-index.txt#L1194) Choose dimensions
- [ ] [X058.2](roadmap/december-index.txt#L1195) Adjust wall height
- [ ] [X058.3](roadmap/december-index.txt#L1196) Set foul territory
- [ ] [X058.4](roadmap/december-index.txt#L1197) Place lights
- [ ] [X058.5](roadmap/december-index.txt#L1198) Preview batter view
- [ ] [X058.6](roadmap/december-index.txt#L1199) Pick surface
- [ ] [X058.7](roadmap/december-index.txt#L1200) Check sightlines
- [ ] [X058.8](roadmap/december-index.txt#L1201) Test custom fence

## Hockey careers and front offices

December [§24](roadmap/december-index.txt#L24)

August [63 · NHL Front Office](MASTER-BUILD-SPEC-2026-08.md#L2014) · [87 · Hockey arcade][r597] · [D99 · NHL career interactive loop](MASTER-BUILD-SPEC-2026-08.md#L6318)

### D57 · Ice time

- [ ] [D57.1](roadmap/december-index.txt#L428) Set forward lines · August [63 L2018-2019][r598]
- [ ] [D57.2](roadmap/december-index.txt#L429) Pair defenders · August [63 L2018-2019][r598]
- [ ] [D57.3](roadmap/december-index.txt#L430) Build power-play units · August [63 L2018-2019][r598]
- [ ] [D57.4](roadmap/december-index.txt#L431) Rotate goalies · August [63 L2020][r599]
- [ ] [D57.5](roadmap/december-index.txt#L432) Manage shift duration · August [63 L2018-2019][r598] [D99 L6320-6325][r600]
- [ ] [D57.6](roadmap/december-index.txt#L433) Review shot quality

### D58 · Personnel

- [ ] [D58.1](roadmap/december-index.txt#L435) Track waiver exposure · August [63 L2027][r601]
- [ ] [D58.2](roadmap/december-index.txt#L436) Negotiate no-trade list · August [63 L2021][r602] [63 L2023][r603] [D99 L6327-6331][r604]
- [ ] [D58.3](roadmap/december-index.txt#L437) Seek clause waiver · August [63 L2021][r602] [63 L2023][r603]
- [ ] [D58.4](roadmap/december-index.txt#L438) Retain salary if permitted · August [63 L2016-2017][r605] [63 L2023][r603]
- [ ] [D58.5](roadmap/december-index.txt#L439) Develop affiliate prospects · August [63 L2027][r601] [D99 L6327-6331][r604]
- [ ] [D58.6](roadmap/december-index.txt#L440) Inspect deadline rentals · August [63 L2023][r603]

### X059 · Hockey lines

Check — Serving players cannot appear on active units.

- [ ] [X059.1](roadmap/december-index.txt#L1204) Set even-strength unit · August [63 L2018-2019][r598]
- [ ] [X059.2](roadmap/december-index.txt#L1205) Set overtime trio · August [63 L2025-2026][r606]
- [ ] [X059.3](roadmap/december-index.txt#L1206) Choose faceoff specialist
- [ ] [X059.4](roadmap/december-index.txt#L1207) Set penalty killers · August [63 L2018-2019][r598]
- [ ] [X059.5](roadmap/december-index.txt#L1208) Assign power-play point · August [63 L2018-2019][r598]
- [ ] [X059.6](roadmap/december-index.txt#L1209) Choose extra attacker
- [ ] [X059.7](roadmap/december-index.txt#L1210) Plan shootout order · August [63 L2025-2026][r606]
- [ ] [X059.8](roadmap/december-index.txt#L1211) Match opponent lines · August [63 L2018-2019][r598]

### X060 · Hockey tactics

Check — An empty-net goal credits the correct situation.

- [ ] [X060.1](roadmap/december-index.txt#L1214) Set forecheck
- [ ] [X060.2](roadmap/december-index.txt#L1215) Choose neutral-zone trap
- [ ] [X060.3](roadmap/december-index.txt#L1216) Adjust defensive collapse
- [ ] [X060.4](roadmap/december-index.txt#L1217) Select dump or carry
- [ ] [X060.5](roadmap/december-index.txt#L1218) Choose shot blocking · August [D99 L6320-6325][r600]
- [ ] [X060.6](roadmap/december-index.txt#L1219) Control line changes
- [ ] [X060.7](roadmap/december-index.txt#L1220) Pull goalie on delay
- [ ] [X060.8](roadmap/december-index.txt#L1221) Challenge where eligible

### X061 · Goalie career

Check — A shared shutout uses the correct team and goalie records.

- [ ] [X061.1](roadmap/december-index.txt#L1224) Choose butterfly tendency
- [ ] [X061.2](roadmap/december-index.txt#L1225) Manage rebound direction · August [D99 L6320-6325][r600]
- [ ] [X061.3](roadmap/december-index.txt#L1226) Play puck
- [ ] [X061.4](roadmap/december-index.txt#L1227) Freeze puck · August [D99 L6320-6325][r600]
- [ ] [X061.5](roadmap/december-index.txt#L1228) Review screened shots
- [ ] [X061.6](roadmap/december-index.txt#L1229) Compare save zones
- [ ] [X061.7](roadmap/december-index.txt#L1230) Choose rest on back-to-back · August [63 L2020][r599]
- [ ] [X061.8](roadmap/december-index.txt#L1231) Track shutout · August [63 L2020][r599]

### X062 · Hockey management

Check — An expired right cannot be traded.

- [ ] [X062.1](roadmap/december-index.txt#L1234) Negotiate entry deal · August [63 L2021][r602] [D99 L6327-6331][r604]
- [ ] [X062.2](roadmap/december-index.txt#L1235) Review qualifying offer · August [63 L2021][r602] [63 L2024][r396]
- [ ] [X062.3](roadmap/december-index.txt#L1236) Track arbitration · August [63 L2021][r602]
- [ ] [X062.4](roadmap/december-index.txt#L1237) Invite camp walk-on · August [63 L2024][r396]
- [ ] [X062.5](roadmap/december-index.txt#L1238) Set affiliate role · August [63 L2027][r601]
- [ ] [X062.6](roadmap/december-index.txt#L1239) Protect expansion list · August [63 L2022][r555]
- [ ] [X062.7](roadmap/december-index.txt#L1240) Check retained obligations · August [63 L2016-2017][r605] [63 L2023][r603]
- [ ] [X062.8](roadmap/december-index.txt#L1241) Track unsigned draft rights · August [63 L2022][r555] [D99 L6327-6331][r604]

## Australian football and rugby

December [§4][r537] · [§13][r360]

August [59 · Front office engine, universal][r545] · [D161 · Fifth milestone: expansion][r607]

### D59 · List management

- [ ] [D59.1](roadmap/december-index.txt#L442) Track draft points by rules edition
- [ ] [D59.2](roadmap/december-index.txt#L443) Prepare matching bids
- [ ] [D59.3](roadmap/december-index.txt#L444) Trade picks
- [ ] [D59.4](roadmap/december-index.txt#L445) Balance tall and small roles
- [ ] [D59.5](roadmap/december-index.txt#L446) Plan interchange rotations
- [ ] [D59.6](roadmap/december-index.txt#L447) Review inside-50 efficiency

### D60 · NRL

- [ ] [D60.1](roadmap/december-index.txt#L449) Set spine combinations
- [ ] [D60.2](roadmap/december-index.txt#L450) Plan interchange bench
- [ ] [D60.3](roadmap/december-index.txt#L451) Manage tackle-set exits
- [ ] [D60.4](roadmap/december-index.txt#L452) Choose last-tackle kick
- [ ] [D60.5](roadmap/december-index.txt#L453) Audit cap commitments
- [ ] [D60.6](roadmap/december-index.txt#L454) Compare meters after contact

### D61 · Match plan

- [ ] [D61.1](roadmap/december-index.txt#L456) Choose scrum or lineout priorities
- [ ] [D61.2](roadmap/december-index.txt#L457) Assign goal kicker
- [ ] [D61.3](roadmap/december-index.txt#L458) Manage front-row cover
- [ ] [D61.4](roadmap/december-index.txt#L459) Select territory strategy
- [ ] [D61.5](roadmap/december-index.txt#L460) Monitor temporary dismissals
- [ ] [D61.6](roadmap/december-index.txt#L461) Review breakdown penalties

### X074 · AFL selection

Check — Unavailable personnel cannot enter rotations.

- [ ] [X074.1](roadmap/december-index.txt#L1354) Set tall forwards
- [ ] [X074.2](roadmap/december-index.txt#L1355) Assign ruck backup
- [ ] [X074.3](roadmap/december-index.txt#L1356) Choose tagger
- [ ] [X074.4](roadmap/december-index.txt#L1357) Plan center bounce mix
- [ ] [X074.5](roadmap/december-index.txt#L1358) Set wing rotations
- [ ] [X074.6](roadmap/december-index.txt#L1359) Inspect interchange budget
- [ ] [X074.7](roadmap/december-index.txt#L1360) Assign substitute under active rules
- [ ] [X074.8](roadmap/december-index.txt#L1361) Save wet-weather side

### X075 · AFL play

Check — Scores reconcile goals and behinds separately.

- [ ] [X075.1](roadmap/december-index.txt#L1364) Choose kick-in target
- [ ] [X075.2](roadmap/december-index.txt#L1365) Set corridor risk
- [ ] [X075.3](roadmap/december-index.txt#L1366) Choose stoppage shape
- [ ] [X075.4](roadmap/december-index.txt#L1367) Plan forward pressure
- [ ] [X075.5](roadmap/december-index.txt#L1368) Push spare defender
- [ ] [X075.6](roadmap/december-index.txt#L1369) Monitor contested marks
- [ ] [X075.7](roadmap/december-index.txt#L1370) Inspect behinds
- [ ] [X075.8](roadmap/december-index.txt#L1371) Compare inside-50 retention

### X076 · AFL offseason

Check — A matched bid cannot reuse spent draft value.

- [ ] [X076.1](roadmap/december-index.txt#L1374) Rank academy bids
- [ ] [X076.2](roadmap/december-index.txt#L1375) Track father-son eligibility
- [ ] [X076.3](roadmap/december-index.txt#L1376) Check points cost
- [ ] [X076.4](roadmap/december-index.txt#L1377) Split picks
- [ ] [X076.5](roadmap/december-index.txt#L1378) Review list vacancies
- [ ] [X076.6](roadmap/december-index.txt#L1379) Select rookie
- [ ] [X076.7](roadmap/december-index.txt#L1380) Compare restricted compensation
- [ ] [X076.8](roadmap/december-index.txt#L1381) Track future picks

### X077 · NRL roles

Check — A withdrawn player is removed from every planned interchange.

- [ ] [X077.1](roadmap/december-index.txt#L1384) Assign fullback
- [ ] [X077.2](roadmap/december-index.txt#L1385) Choose halves pairing
- [ ] [X077.3](roadmap/december-index.txt#L1386) Set dummy-half rotation
- [ ] [X077.4](roadmap/december-index.txt#L1387) Pick bench utility
- [ ] [X077.5](roadmap/december-index.txt#L1388) Plan interchange windows
- [ ] [X077.6](roadmap/december-index.txt#L1389) Select conversion kicker
- [ ] [X077.7](roadmap/december-index.txt#L1390) Assign captain challenge
- [ ] [X077.8](roadmap/december-index.txt#L1391) Review representative absences

### X078 · NRL tactics

Check — A temporary dismissal expires at the correct play clock.

- [ ] [X078.1](roadmap/december-index.txt#L1394) Plan early-set carries
- [ ] [X078.2](roadmap/december-index.txt#L1395) Kick for territory
- [ ] [X078.3](roadmap/december-index.txt#L1396) Attempt repeat set
- [ ] [X078.4](roadmap/december-index.txt#L1397) Target short side
- [ ] [X078.5](roadmap/december-index.txt#L1398) Choose field goal
- [ ] [X078.6](roadmap/december-index.txt#L1399) Manage sin bin
- [ ] [X078.7](roadmap/december-index.txt#L1400) Compare post-contact meters
- [ ] [X078.8](roadmap/december-index.txt#L1401) Review missed tackles

### X079 · Union

Check — Try, conversion and penalty events reconcile with standings criteria.

- [ ] [X079.1](roadmap/december-index.txt#L1404) Choose lineout caller
- [ ] [X079.2](roadmap/december-index.txt#L1405) Set scrum replacements
- [ ] [X079.3](roadmap/december-index.txt#L1406) Decide posts or corner
- [ ] [X079.4](roadmap/december-index.txt#L1407) Plan maul
- [ ] [X079.5](roadmap/december-index.txt#L1408) Choose box kick
- [ ] [X079.6](roadmap/december-index.txt#L1409) Set defensive width
- [ ] [X079.7](roadmap/december-index.txt#L1410) Compare gain-line success
- [ ] [X079.8](roadmap/december-index.txt#L1411) Inspect bonus points

## Racing teams and drivers

December [§4][r537] · [§10][r217]

August [59 · Front office engine, universal][r545] · [D161 · Fifth milestone: expansion][r607]

### D62 · Team principal

- [ ] [D62.1](roadmap/december-index.txt#L463) Sign driver pairing
- [ ] [D62.2](roadmap/december-index.txt#L464) Schedule upgrades
- [ ] [D62.3](roadmap/december-index.txt#L465) Allocate research budget
- [ ] [D62.4](roadmap/december-index.txt#L466) Call pit strategy
- [ ] [D62.5](roadmap/december-index.txt#L467) Issue team orders
- [ ] [D62.6](roadmap/december-index.txt#L468) Respond to safety car

### X063 · Race weekend

Check — A grid penalty changes starting order without rewriting qualifying times.

- [ ] [X063.1](roadmap/december-index.txt#L1244) Select practice program
- [ ] [X063.2](roadmap/december-index.txt#L1245) Plan qualifying run
- [ ] [X063.3](roadmap/december-index.txt#L1246) Check track evolution
- [ ] [X063.4](roadmap/december-index.txt#L1247) Choose starting compound
- [ ] [X063.5](roadmap/december-index.txt#L1248) Review penalties
- [ ] [X063.6](roadmap/december-index.txt#L1249) Inspect grid
- [ ] [X063.7](roadmap/december-index.txt#L1250) Set launch approach
- [ ] [X063.8](roadmap/december-index.txt#L1251) Preview forecast

### X064 · Race engineer

Check — Engineer estimates reflect fuel and traffic assumptions.

- [ ] [X064.1](roadmap/december-index.txt#L1254) Adjust wing balance
- [ ] [X064.2](roadmap/december-index.txt#L1255) Choose brake bias
- [ ] [X064.3](roadmap/december-index.txt#L1256) Set differential
- [ ] [X064.4](roadmap/december-index.txt#L1257) Monitor tire temperatures
- [ ] [X064.5](roadmap/december-index.txt#L1258) Conserve energy
- [ ] [X064.6](roadmap/december-index.txt#L1259) Deploy overtake
- [ ] [X064.7](roadmap/december-index.txt#L1260) Change target lap
- [ ] [X064.8](roadmap/december-index.txt#L1261) Request teammate gap

### X065 · Pit wall

Check — A double stack accounts for service queue.

- [ ] [X065.1](roadmap/december-index.txt#L1264) Compare undercut
- [ ] [X065.2](roadmap/december-index.txt#L1265) Compare overcut
- [ ] [X065.3](roadmap/december-index.txt#L1266) Stack both drivers
- [ ] [X065.4](roadmap/december-index.txt#L1267) Request wing repair
- [ ] [X065.5](roadmap/december-index.txt#L1268) React to rain
- [ ] [X065.6](roadmap/december-index.txt#L1269) Stay out under caution
- [ ] [X065.7](roadmap/december-index.txt#L1270) Serve penalty
- [ ] [X065.8](roadmap/december-index.txt#L1271) Abort pending stop

### X066 · Constructor

Check — A failed part produces a delay and a visible recovery choice.

- [ ] [X066.1](roadmap/december-index.txt#L1274) Assign development slot
- [ ] [X066.2](roadmap/december-index.txt#L1275) Rush part
- [ ] [X066.3](roadmap/december-index.txt#L1276) Test reliability
- [ ] [X066.4](roadmap/december-index.txt#L1277) Choose engine supplier
- [ ] [X066.5](roadmap/december-index.txt#L1278) Approve facility upgrade
- [ ] [X066.6](roadmap/december-index.txt#L1279) Compare driver feedback
- [ ] [X066.7](roadmap/december-index.txt#L1280) Check budget limit
- [ ] [X066.8](roadmap/december-index.txt#L1281) Prepare for rule change

### X067 · Time trial

Check — An invalid lap remains reviewable without replacing a valid record.

- [ ] [X067.1](roadmap/december-index.txt#L1284) Choose ghost
- [ ] [X067.2](roadmap/december-index.txt#L1285) Hide ghost
- [ ] [X067.3](roadmap/december-index.txt#L1286) Show sector delta
- [ ] [X067.4](roadmap/december-index.txt#L1287) Restart lap
- [ ] [X067.5](roadmap/december-index.txt#L1288) Review track limits
- [ ] [X067.6](roadmap/december-index.txt#L1289) Compare telemetry
- [ ] [X067.7](roadmap/december-index.txt#L1290) Browse equal setups
- [ ] [X067.8](roadmap/december-index.txt#L1291) Save personal best

## Fight careers and promotion

December [§4][r537] · [§10][r217]

August [59 · Front office engine, universal][r545] · [D161 · Fifth milestone: expansion][r607]

### D63 · Fight camp

- [ ] [D63.1](roadmap/december-index.txt#L470) Accept short-notice bout
- [ ] [D63.2](roadmap/december-index.txt#L471) Allocate sparring time
- [ ] [D63.3](roadmap/december-index.txt#L472) Study opponent stance
- [ ] [D63.4](roadmap/december-index.txt#L473) Learn counter move
- [ ] [D63.5](roadmap/december-index.txt#L474) Manage career wear
- [ ] [D63.6](roadmap/december-index.txt#L475) Negotiate title opportunity

### X068 · Fight preparation

Check — A cancelled bout closes only the affected commitments.

- [ ] [X068.1](roadmap/december-index.txt#L1294) Choose weight class
- [ ] [X068.2](roadmap/december-index.txt#L1295) Request longer camp
- [ ] [X068.3](roadmap/december-index.txt#L1296) Invite sparring partner
- [ ] [X068.4](roadmap/december-index.txt#L1297) Learn transition
- [ ] [X068.5](roadmap/december-index.txt#L1298) Watch opponent tape
- [ ] [X068.6](roadmap/december-index.txt#L1299) Schedule interview
- [ ] [X068.7](roadmap/december-index.txt#L1300) Choose entrance
- [ ] [X068.8](roadmap/december-index.txt#L1301) Confirm bout terms

### X069 · Fight tactics

Check — Stamina and damage carry between rounds under stated rules.

- [ ] [X069.1](roadmap/december-index.txt#L1304) Switch stance
- [ ] [X069.2](roadmap/december-index.txt#L1305) Target body
- [ ] [X069.3](roadmap/december-index.txt#L1306) Check leg kick
- [ ] [X069.4](roadmap/december-index.txt#L1307) Attempt takedown
- [ ] [X069.5](roadmap/december-index.txt#L1308) Defend transition
- [ ] [X069.6](roadmap/december-index.txt#L1309) Work from clinch
- [ ] [X069.7](roadmap/december-index.txt#L1310) Manage round pace
- [ ] [X069.8](roadmap/december-index.txt#L1311) Ask corner advice

### X070 · Combat legacy

Check — Prestige never resets the original career.

- [ ] [X070.1](roadmap/december-index.txt#L1314) Inspect judges by round
- [ ] [X070.2](roadmap/december-index.txt#L1315) Review finish method
- [ ] [X070.3](roadmap/december-index.txt#L1316) Request rematch
- [ ] [X070.4](roadmap/december-index.txt#L1317) Move division
- [ ] [X070.5](roadmap/december-index.txt#L1318) Vacate title
- [ ] [X070.6](roadmap/december-index.txt#L1319) Watch ranking changes
- [ ] [X070.7](roadmap/december-index.txt#L1320) Track defenses
- [ ] [X070.8](roadmap/december-index.txt#L1321) Start optional prestige branch

## Golf tours and equipment

December [§4][r537] · [§10][r217]

August [59 · Front office engine, universal][r545] · [D161 · Fifth milestone: expansion][r607]

### D64 · Tour

- [ ] [D64.1](roadmap/december-index.txt#L477) Choose tournaments
- [ ] [D64.2](roadmap/december-index.txt#L478) Build shot repertoire
- [ ] [D64.3](roadmap/december-index.txt#L479) Read wind and lie
- [ ] [D64.4](roadmap/december-index.txt#L480) Select safe landing zone
- [ ] [D64.5](roadmap/december-index.txt#L481) Track cut line
- [ ] [D64.6](roadmap/december-index.txt#L482) Review strokes gained

### X071 · Golf bag

Check — One club change updates distances and bag legality.

- [ ] [X071.1](roadmap/december-index.txt#L1324) Swap club
- [ ] [X071.2](roadmap/december-index.txt#L1325) Compare carry gaps
- [ ] [X071.3](roadmap/december-index.txt#L1326) Choose loft
- [ ] [X071.4](roadmap/december-index.txt#L1327) Select ball flight
- [ ] [X071.5](roadmap/december-index.txt#L1328) Set spin
- [ ] [X071.6](roadmap/december-index.txt#L1329) Check lie penalty
- [ ] [X071.7](roadmap/december-index.txt#L1330) Preview wind
- [ ] [X071.8](roadmap/december-index.txt#L1331) Choose bailout target

### X072 · Golf round

Check — Penalties and conceded holes follow stroke or match play rules.

- [ ] [X072.1](roadmap/december-index.txt#L1334) Read green slope
- [ ] [X072.2](roadmap/december-index.txt#L1335) Use practice putt
- [ ] [X072.3](roadmap/december-index.txt#L1336) Choose draw or fade
- [ ] [X072.4](roadmap/december-index.txt#L1337) Declare unplayable
- [ ] [X072.5](roadmap/december-index.txt#L1338) Select drop zone
- [ ] [X072.6](roadmap/december-index.txt#L1339) Concede eligible putt
- [ ] [X072.7](roadmap/december-index.txt#L1340) Inspect scorecard
- [ ] [X072.8](roadmap/december-index.txt#L1341) Resume next hole

### X073 · Tour ladder

Check — Short rounds retain a complete auditable scorecard.

- [ ] [X073.1](roadmap/december-index.txt#L1344) Start as amateur
- [ ] [X073.2](roadmap/december-index.txt#L1345) Enter qualifier
- [ ] [X073.3](roadmap/december-index.txt#L1346) Review entry exemption
- [ ] [X073.4](roadmap/december-index.txt#L1347) Choose full or short rounds
- [ ] [X073.5](roadmap/december-index.txt#L1348) Track projected cut
- [ ] [X073.6](roadmap/december-index.txt#L1349) Compare leaderboard ties
- [ ] [X073.7](roadmap/december-index.txt#L1350) Follow playoff holes
- [ ] [X073.8](roadmap/december-index.txt#L1351) Inspect season points

## Off-field life, relationships and reputation

December [§17][r608] · [§25][r609]

August [51 · Player life](MASTER-BUILD-SPEC-2026-08.md#L1752) · [53 · Media / headlines][r433] · [54 · Player relationships](MASTER-BUILD-SPEC-2026-08.md#L1817) · [55 · Rivalry system][r434] · [150 · New game idea: Sports Media](MASTER-BUILD-SPEC-2026-08.md#L3682) · [151 · New game idea: Career Rescue](MASTER-BUILD-SPEC-2026-08.md#L3689) · [174 · The Sports Life Loop][r610] · [D85 · Soccer Career life events](MASTER-BUILD-SPEC-2026-08.md#L6104) · [D86 · Life choice safety](MASTER-BUILD-SPEC-2026-08.md#L6126) · [D87 · Career fame](MASTER-BUILD-SPEC-2026-08.md#L6134) · [D88 · Career social media](MASTER-BUILD-SPEC-2026-08.md#L6147) · [D89 · Career brand](MASTER-BUILD-SPEC-2026-08.md#L6160)

### D65 · Weekly plans

- [ ] [D65.1][r611] Visit family · August [51 L1754-1755][r612] [D85 L6106-6108][r613]
- [ ] [D65.2](roadmap/december-index.txt#L485) Make time for a teammate
- [ ] [D65.3](roadmap/december-index.txt#L486) Study for qualifications · August [51 L1762-1762][r614]
- [ ] [D65.4](roadmap/december-index.txt#L487) Attend sponsor shoot · August [51 L1765-1766][r615] [52 L1777-1779][r616] [D89 L6162-6163][r617]
- [ ] [D65.5](roadmap/december-index.txt#L488) Rest at home · August [51 L1767-1769][r618]
- [ ] [D65.6](roadmap/december-index.txt#L489) Decline an invitation · August [51 L1767-1769][r618]

### D66 · Relationships

- [ ] [D66.1][r619] Remember a promise · August [51 L1756-1757][r620] [D37 L5337-5338][r393]
- [ ] [D66.2](roadmap/december-index.txt#L492) Resolve teammate dispute · August [54 L1819-1822][r137] [54 L1839-1841][r136]
- [ ] [D66.3](roadmap/december-index.txt#L493) Mentor a rookie · August [54 L1819-1822][r137]
- [ ] [D66.4](roadmap/december-index.txt#L494) Reconcile with former coach · August [54 L1819-1822][r137] [D85 L6113-6114][r621]
- [ ] [D66.5](roadmap/december-index.txt#L495) Discuss relocation · August [51 L1756-1757][r620] [54 L1839-1841][r136] · [Partial](../src/test/phoneLanguage.test.tsx) — [Shared report](#evidence-d66-5)
- [ ] [D66.6](roadmap/december-index.txt#L496) Maintain friendships after trade · August [51 L1756-1757][r620] [B L4356-4363][r193] [D85 L6106-6108][r613]

### D67 · Reputation

- [ ] [D67.1](roadmap/december-index.txt#L498) Answer a difficult question · August [54 L1823-1825][r622] [148 L3661-3664][r623] [B L4356-4363][r193] [D85 L6109-6110][r624] [D96 L6267-6269][r180]
- [ ] [D67.2](roadmap/december-index.txt#L499) Challenge a false rumor · August [51 L1763-1764][r625] [53 L1796-1796][r438] [53 L1803-1803][r439] [D85 L6111-6112][r132] [D87 L6140-6143][r626]
- [ ] [D67.3](roadmap/december-index.txt#L500) Credit a teammate
- [ ] [D67.4](roadmap/december-index.txt#L501) Accept a local partnership · August [52 L1782-1782][r627] [B L4356-4363][r193] [D85 L6109-6110][r624] [D96 L6267-6269][r180]
- [ ] [D67.5](roadmap/december-index.txt#L502) Organize community event
- [ ] [D67.6](roadmap/december-index.txt#L503) Review stakeholder reactions · August [52 L1784-1786][r628] [53 L1797-1799][r449] [54 L1823-1825][r622] [55 L1852-1856][r224] [148 L3661-3664][r623] [D32 L5243-5248][r311] [D85 L6109-6110][r624] [D85 L6113-6114][r621] [D87 L6140-6143][r626] [D88 L6149-6154][r440] [P L7633-7638][r299]

### X092 · Early life

Check — Background provides different opportunities without a permanent progression lock.

- [ ] [X092.1](roadmap/december-index.txt#L1534) Pick household background
- [ ] [X092.2](roadmap/december-index.txt#L1535) Choose school activity
- [ ] [X092.3](roadmap/december-index.txt#L1536) Make a friend
- [ ] [X092.4](roadmap/december-index.txt#L1537) Apply for scholarship
- [ ] [X092.5](roadmap/december-index.txt#L1538) Take part-time work
- [ ] [X092.6](roadmap/december-index.txt#L1539) Volunteer locally
- [ ] [X092.7](roadmap/december-index.txt#L1540) Choose vocational track
- [ ] [X092.8](roadmap/december-index.txt#L1541) Select university major

### X093 · Relationships

Check — One decision cannot generate duplicate relationship changes.

- [ ] [X093.1](roadmap/december-index.txt#L1544) Remember birthdays
- [ ] [X093.2](roadmap/december-index.txt#L1545) Plan a visit · August [51 L1754-1755][r612]
- [ ] [X093.3](roadmap/december-index.txt#L1546) Send congratulations
- [ ] [X093.4](roadmap/december-index.txt#L1547) Offer help
- [ ] [X093.5](roadmap/december-index.txt#L1548) Decline a request · August [54 L1835-1838][r135]
- [ ] [X093.6](roadmap/december-index.txt#L1549) Discuss a move · August [51 L1756-1757][r620] [54 L1835-1838][r135] · [Partial](../src/test/phoneLanguage.test.tsx) — [Shared report](#evidence-d66-5)
- [ ] [X093.7](roadmap/december-index.txt#L1550) Repair a missed commitment · August [51 L1756-1757][r620]
- [ ] [X093.8](roadmap/december-index.txt#L1551) See shared memories · August [D85 L6106-6108][r613]

### X094 · Household

Check — Private family stories use fictional characters with age-appropriate settings.

- [ ] [X094.1](roadmap/december-index.txt#L1554) Choose shared housing · August [51 L1758-1758][r629]
- [ ] [X094.2](roadmap/december-index.txt#L1555) Discuss partnership goals
- [ ] [X094.3](roadmap/december-index.txt#L1556) Plan family time · August [51 L1754-1755][r612]
- [ ] [X094.4](roadmap/december-index.txt#L1557) Arrange childcare
- [ ] [X094.5](roadmap/december-index.txt#L1558) Relocate household
- [ ] [X094.6](roadmap/december-index.txt#L1559) Maintain long-distance ties · August [51 L1756-1757][r620]
- [ ] [X094.7](roadmap/december-index.txt#L1560) Choose heirloom
- [ ] [X094.8](roadmap/december-index.txt#L1561) Review family tree

### X095 · Education and jobs

Check — A new job updates the calendar before the next advance.

- [ ] [X095.1](roadmap/december-index.txt#L1564) Apply for internship
- [ ] [X095.2](roadmap/december-index.txt#L1565) Prepare for interview
- [ ] [X095.3](roadmap/december-index.txt#L1566) Negotiate schedule
- [ ] [X095.4](roadmap/december-index.txt#L1567) Request raise
- [ ] [X095.5](roadmap/december-index.txt#L1568) Pursue certification · August [51 L1762-1762][r614]
- [ ] [X095.6](roadmap/december-index.txt#L1569) Switch industry
- [ ] [X095.7](roadmap/december-index.txt#L1570) Train an assistant
- [ ] [X095.8](roadmap/december-index.txt#L1571) Review pension in game

### X099 · Personal phone

Check — One reply closes all duplicate prompts for that thread.

- [ ] [X099.1](roadmap/december-index.txt#L1604) Read group chat
- [ ] [X099.2](roadmap/december-index.txt#L1605) Call agent
- [ ] [X099.3](roadmap/december-index.txt#L1606) Reply later · [Partial](../src/test/phoneLanguage.test.tsx) — In Soccer Career, leave a message unanswered, reopen the saved conversation and continue in English or Brazilian Portuguese. The player can return to a pending choice. A scheduled reminder and other sports remain open.
- [ ] [X099.4](roadmap/december-index.txt#L1607) Save contact
- [ ] [X099.5](roadmap/december-index.txt#L1608) Set quiet hours · August [D56 L5660-5666][r630]
- [ ] [X099.6](roadmap/december-index.txt#L1609) Review calendar invite
- [ ] [X099.7](roadmap/december-index.txt#L1610) Mute public reactions · August [D88 L6149-6154][r440]
- [ ] [X099.8](roadmap/december-index.txt#L1611) Open linked contract

### X100 · Public profile

Check — News distinguishes verified outcomes from fictional speculation.

- [ ] [X100.1](roadmap/december-index.txt#L1614) Set public bio · August [51 L1763-1764][r625] [52 L1780-1780][r631]
- [ ] [X100.2](roadmap/december-index.txt#L1615) Choose interview posture · August [54 L1823-1825][r622]
- [ ] [X100.3](roadmap/december-index.txt#L1616) Approve sponsor content · August [51 L1765-1766][r615] [52 L1780-1780][r631] [52 L1781-1781][r632] [D87 L6136-6139][r452] [D89 L6162-6163][r617] [D89 L6166-6166][r633]
- [ ] [X100.4](roadmap/december-index.txt#L1617) Attend fan signing · August [54 L1823-1825][r622]
- [ ] [X100.5](roadmap/december-index.txt#L1618) Run charity event
- [ ] [X100.6](roadmap/december-index.txt#L1619) Decline rivalry bait · August [55 L1847-1850][r223] [55 L1852-1856][r224] [55 L1857-1858][r205]
- [ ] [X100.7](roadmap/december-index.txt#L1620) Respond to criticism · August [51 L1763-1764][r625] [52 L1784-1786][r628] [D88 L6149-6154][r440]
- [ ] [X100.8](roadmap/december-index.txt#L1621) View regional following · August [51 L1763-1764][r625] [52 L1784-1786][r628] [D87 L6136-6139][r452] [D89 L6166-6166][r633]

### X104 · Generations

Check — A successor has independent ability and an intact historical link.

- [ ] [X104.1](roadmap/december-index.txt#L1654) Choose heir
- [ ] [X104.2](roadmap/december-index.txt#L1655) Review inheritance
- [ ] [X104.3](roadmap/december-index.txt#L1656) Preserve family memorabilia
- [ ] [X104.4](roadmap/december-index.txt#L1657) Follow apprentice
- [ ] [X104.5](roadmap/december-index.txt#L1658) See old neighborhood change
- [ ] [X104.6](roadmap/december-index.txt#L1659) Visit retired teammate
- [ ] [X104.7](roadmap/december-index.txt#L1660) Track descendants in league
- [ ] [X104.8](roadmap/december-index.txt#L1661) Compare family records

## Money, city, business and second careers

December [§17][r608] · [§25][r609]

August [52 · Sponsorships / brand][r177] · [80 · Stadium Tycoon / Sports Empire][r634] · [81 · Sports Empire idle loop][r635] · [D116 · Sports Empire architecture][r636] · [D117 · Sports Empire economy][r637]

### D68 · Personal finances

- [ ] [D68.1](roadmap/december-index.txt#L505) Inspect take-home game income · August [3 L141-145][r550] [51 L1765-1766][r615] [D85 L6116][r638]
- [ ] [D68.2](roadmap/december-index.txt#L506) Compare housing costs · August [51 L1758-1758][r629]
- [ ] [D68.3](roadmap/december-index.txt#L507) Lease training space
- [ ] [D68.4](roadmap/december-index.txt#L508) Budget for travel · August [51 L1759-1760][r639]
- [ ] [D68.5](roadmap/december-index.txt#L509) Fund a scholarship
- [ ] [D68.6](roadmap/december-index.txt#L510) Set a retirement reserve · August [D85 L6116][r638]

### D69 · City activities

- [ ] [D69.1][r640] Visit gym
- [ ] [D69.2](roadmap/december-index.txt#L513) Play pickup at local court
- [ ] [D69.3](roadmap/december-index.txt#L514) Meet an agent at café
- [ ] [D69.4](roadmap/december-index.txt#L515) Attend alumni night
- [ ] [D69.5](roadmap/december-index.txt#L516) Host youth clinic
- [ ] [D69.6](roadmap/december-index.txt#L517) Unlock a neighborhood event

### D70 · Businesses

- [ ] [D70.1][r641] Scout locations
- [ ] [D70.2](roadmap/december-index.txt#L520) Start training academy
- [ ] [D70.3](roadmap/december-index.txt#L521) Hire operator
- [ ] [D70.4](roadmap/december-index.txt#L522) Set program fees
- [ ] [D70.5](roadmap/december-index.txt#L523) Respond to weak demand
- [ ] [D70.6](roadmap/december-index.txt#L524) Sell or hand over operations

### D71 · After sport

- [ ] [D71.1][r642] Earn coaching credentials
- [ ] [D71.2](roadmap/december-index.txt#L527) Become analyst
- [ ] [D71.3](roadmap/december-index.txt#L528) Represent prospects
- [ ] [D71.4](roadmap/december-index.txt#L529) Run a club
- [ ] [D71.5](roadmap/december-index.txt#L530) Pursue unrelated career
- [ ] [D71.6](roadmap/december-index.txt#L531) Continue with a fictional successor

### X096 · Home

Check — A move preserves earned objects and records running costs.

- [ ] [X096.1](roadmap/december-index.txt#L1574) Compare neighborhoods
- [ ] [X096.2](roadmap/december-index.txt#L1575) Rent apartment · August [51 L1758-1758][r629]
- [ ] [X096.3](roadmap/december-index.txt#L1576) Buy fictional property · August [51 L1758-1758][r629]
- [ ] [X096.4](roadmap/december-index.txt#L1577) Choose furniture theme
- [ ] [X096.5](roadmap/december-index.txt#L1578) Place trophy
- [ ] [X096.6](roadmap/december-index.txt#L1579) Upgrade gym
- [ ] [X096.7](roadmap/december-index.txt#L1580) Hire caretaker
- [ ] [X096.8](roadmap/december-index.txt#L1581) List for sale

### X097 · Garage

Check — Selling an active vehicle resets transport to a valid option.

- [ ] [X097.1](roadmap/december-index.txt#L1584) Browse fictional vehicles
- [ ] [X097.2](roadmap/december-index.txt#L1585) Test preview
- [ ] [X097.3](roadmap/december-index.txt#L1586) Choose paint
- [ ] [X097.4](roadmap/december-index.txt#L1587) Set preferred vehicle · August [51 L1759-1760][r639]
- [ ] [X097.5](roadmap/december-index.txt#L1588) Pick garage slot
- [ ] [X097.6](roadmap/december-index.txt#L1589) Compare upkeep
- [ ] [X097.7](roadmap/december-index.txt#L1590) Trade in
- [ ] [X097.8](roadmap/december-index.txt#L1591) Retrieve stored vehicle

### X098 · City map

Check — List view and map expose identical actions.

- [ ] [X098.1](roadmap/december-index.txt#L1594) Filter open venues
- [ ] [X098.2](roadmap/december-index.txt#L1595) Pin activity
- [ ] [X098.3](roadmap/december-index.txt#L1596) Preview travel time · August [51 L1759-1760][r639]
- [ ] [X098.4](roadmap/december-index.txt#L1597) Choose fast travel · August [51 L1759-1760][r639]
- [ ] [X098.5](roadmap/december-index.txt#L1598) Save favorite venue
- [ ] [X098.6](roadmap/december-index.txt#L1599) View upcoming events
- [ ] [X098.7](roadmap/december-index.txt#L1600) Accept group invite
- [ ] [X098.8](roadmap/december-index.txt#L1601) Return home

### X101 · Business operations

Check — Revenue accrues once per simulated period.

- [ ] [X101.1](roadmap/december-index.txt#L1624) Name venture
- [ ] [X101.2](roadmap/december-index.txt#L1625) Choose location
- [ ] [X101.3](roadmap/december-index.txt#L1626) Compare rent with demand
- [ ] [X101.4](roadmap/december-index.txt#L1627) Hire staff
- [ ] [X101.5](roadmap/december-index.txt#L1628) Buy equipment
- [ ] [X101.6](roadmap/december-index.txt#L1629) Set operating hours
- [ ] [X101.7](roadmap/december-index.txt#L1630) Review customer feedback
- [ ] [X101.8](roadmap/december-index.txt#L1631) Expand to another district

### X102 · Business setbacks

Check — A closed business stops recurring charges except disclosed obligations.

- [ ] [X102.1](roadmap/december-index.txt#L1634) Address staff vacancy · August [D135 L6904-6908][r70]
- [ ] [X102.2](roadmap/december-index.txt#L1635) Repair facility
- [ ] [X102.3](roadmap/december-index.txt#L1636) Review falling demand
- [ ] [X102.4](roadmap/december-index.txt#L1637) Pause expansion
- [ ] [X102.5](roadmap/december-index.txt#L1638) Seek game-world partner
- [ ] [X102.6](roadmap/december-index.txt#L1639) Renegotiate lease
- [ ] [X102.7](roadmap/december-index.txt#L1640) Sell stake
- [ ] [X102.8](roadmap/december-index.txt#L1641) Close venture

### X103 · Side activities

Check — Optional activities do not hold up the next match.

- [ ] [X103.1](roadmap/december-index.txt#L1644) Enter street tournament
- [ ] [X103.2](roadmap/december-index.txt#L1645) Play trivia night
- [ ] [X103.3](roadmap/december-index.txt#L1646) Try precision challenge
- [ ] [X103.4](roadmap/december-index.txt#L1647) Coach local youth
- [ ] [X103.5](roadmap/december-index.txt#L1648) Visit museum
- [ ] [X103.6](roadmap/december-index.txt#L1649) Collect venue stamps
- [ ] [X103.7](roadmap/december-index.txt#L1650) Organize charity race
- [ ] [X103.8](roadmap/december-index.txt#L1651) Build event playlist

## Perfect Season

December [§2][r453] · [§10][r217]

August [17 · Global game contract][r454] · [106 · Sport-specific difficulty][r98] · [D151 · Difficulty rule][r643]

### D72 · Perfect Season

- [ ] [D72.1](roadmap/december-index.txt#L533) Choose era pool / [X105.1](roadmap/december-index.txt#L1664) Choose historic roster year · August [68 L2154-2157][r644] [69 L2163-2171][r571] [73 L2258-2262][r645]
- [ ] [D72.2](roadmap/december-index.txt#L534) Lock formation
- [ ] [D72.3](roadmap/december-index.txt#L535) Roll a team
- [ ] [D72.4][r646] Spend a scarce reroll
- [ ] [D72.5][r647] Bank a wildcard
- [ ] [D72.6](roadmap/december-index.txt#L538) Sim schedule and find first loss

### X105 · Perfect Season

Check — Every remaining slot has a reachable legal pick or a documented free redraw.

- [ ] [X105.2](roadmap/december-index.txt#L1665) Inspect eligible clubs
- [ ] [X105.3](roadmap/december-index.txt#L1666) Set duplicate-team policy
- [ ] [X105.4](roadmap/december-index.txt#L1667) Preview position pool
- [ ] [X105.5](roadmap/december-index.txt#L1668) Freeze one draw
- [ ] [X105.6](roadmap/december-index.txt#L1669) Undo before reveal
- [ ] [X105.7](roadmap/december-index.txt#L1670) Compare strength by unit
- [ ] [X105.8](roadmap/december-index.txt#L1671) Review hardest opponent

Shared decisions · X105.1 → D72.1

## Bingo

December [§2][r453] · [§28][r1]

August [71 · Sports Bingo](MASTER-BUILD-SPEC-2026-08.md#L2208) · [99 · Sports Bingo + Draft + Cards shared data][r648] · [112 · Clue Auction / Alphabet Sprint / Bingo][r649] · [D105 · Sports Bingo server logic](MASTER-BUILD-SPEC-2026-08.md#L6424)

### D73 · Bingo

- [ ] [D73.1][r650] Inspect criterion definition / [X106.1](roadmap/december-index.txt#L1674) Inspect row definition / [X106.2](roadmap/december-index.txt#L1675) Inspect column definition · August [18 L802-807][r651] [71 L2210-2218][r652] [112 L3063-3067][r653] [E3 L7320-7324][r654] [P L7644-7648][r655]
- [ ] [D73.2](roadmap/december-index.txt#L541) Search aliases / [X106.3](roadmap/december-index.txt#L1676) Show alternate names · August [6 L280-284][r521]
- [ ] [D73.3](roadmap/december-index.txt#L542) Preview eligibility · August [6 L265-274][r526] [6 L280-284][r521] [71 L2210-2218][r652] [71 L2220-2221][r656] [B L4376-4385][r657] [D14 L4847-4851][r658] [D14 L4852-4854][r659] [D72 L5922-5923][r660] [D73 L5929-5937][r661] [E2 L7314-7317][r662]
- [ ] [D73.4](roadmap/december-index.txt#L543) Challenge disputed cell
- [ ] [D73.5][r663] Reveal supporting season · [Partial](../src/test/playerBingoClubRotation.test.ts) — Football placements can show the latest matching club season and its recorded totals. Check unknown years and dismissals credited outside club records separately. Dated evidence for other criteria remains open.
- [ ] [D73.6](roadmap/december-index.txt#L545) Retry with same board · August [D105 L6426-6431][r664] · [Partial](../src/test/retroBingoPage.test.tsx) — Replay the same 2005–06 deal for practice without another score credit. Check other boards and server-issued challenges separately.

### X106 · Bingo detail

Check — A pending dispute cannot erase a completed board.

- [ ] [X106.4](roadmap/december-index.txt#L1677) Check edition cutoff · August [71 L2210-2218][r652] · [Partial](../src/test/retroBingo.test.ts) — [Shared report](#evidence-x106-4)
- [ ] [X106.5](roadmap/december-index.txt#L1678) Flag ambiguous year
- [ ] [X106.6](roadmap/december-index.txt#L1679) See used answers · August [71 L2220-2221][r656] · [Partial](../src/test/retroBingo.test.ts) — [Shared report](#evidence-x106-4)
- [ ] [X106.7](roadmap/december-index.txt#L1680) Choose diagonal rules
- [ ] [X106.8](roadmap/december-index.txt#L1681) Review disputed evidence

Shared decisions · X106.1 → D73.1 · X106.2 → D73.1 · X106.3 → D73.2

## Quick games, grids, rankings and trivia

December [§2][r453] · [§28][r1]

August [68 · NBA Stat Line](MASTER-BUILD-SPEC-2026-08.md#L2123) · [72 · Search and Discard](MASTER-BUILD-SPEC-2026-08.md#L2236) · [74 · Rarity](MASTER-BUILD-SPEC-2026-08.md#L2274) · [77 · Banker offer / player deal games](MASTER-BUILD-SPEC-2026-08.md#L2335) · [107 · Quality control for puzzles](MASTER-BUILD-SPEC-2026-08.md#L2994) · [108 · Who Am I / Rodri-type data bugs](MASTER-BUILD-SPEC-2026-08.md#L3011) · [109 · Footle / Career Quiz / Higher-Lower / Connections pools](MASTER-BUILD-SPEC-2026-08.md#L3025) · [110 · Career Ladder](MASTER-BUILD-SPEC-2026-08.md#L3039) · [111 · Missing XI](MASTER-BUILD-SPEC-2026-08.md#L3049) · [112 · Clue Auction / Alphabet Sprint / Bingo][r649] · [114 · World Cup / event-specific games][r189] · [139 · Mixed sports modes](MASTER-BUILD-SPEC-2026-08.md#L3554) · [F · NBA Stat Line detailed spec](MASTER-BUILD-SPEC-2026-08.md#L7332)

### D74 · Timed trivia

- [ ] [D74.1](roadmap/december-index.txt#L547) Select league mix
- [ ] [D74.2](roadmap/december-index.txt#L548) Start on first input
- [ ] [D74.3][r665] Accept alternate spellings · August [112 L3072-3074][r666]
- [ ] [D74.4][r667] Chain rare answers
- [ ] [D74.5](roadmap/december-index.txt#L551) Review missed answers · [Partial](../src/test/gridAnswerReview.test.tsx) — Timed Classic Soccer Grid retains the last failed attempt until another selection, settings change or overtime. Network and malformed decisions keep a free retry. Keep broader timed game history open.
- [ ] [D74.6](roadmap/december-index.txt#L552) Race a personal best

### D75 · Blind ranking

- [ ] [D75.1](roadmap/december-index.txt#L554) Select category
- [ ] [D75.2](roadmap/december-index.txt#L555) Lock a slot before reveal
- [ ] [D75.3](roadmap/december-index.txt#L556) Use one optional swap
- [ ] [D75.4](roadmap/december-index.txt#L557) Compare final order
- [ ] [D75.5](roadmap/december-index.txt#L558) Review ranking metric
- [ ] [D75.6](roadmap/december-index.txt#L559) Share spoiler-free result · August [1 L64-65][r668] [102 L2881-2888][r669] [174 L4149-4157][r52] [B L4326-4329][r18] [D121 L6676-6681][r670] [I L7444-7447][r23]

### X107 · Timed games

Check — Background tab handling is disclosed before a ranked run.

- [ ] [X107.1](roadmap/december-index.txt#L1684) Choose keyboard layout
- [ ] [X107.2](roadmap/december-index.txt#L1685) Test spelling rules · August [112 L3063-3067][r653] [112 L3072-3074][r666]
- [ ] [X107.3](roadmap/december-index.txt#L1686) Toggle hints · August [20 L868-876][r671]
- [ ] [X107.4](roadmap/december-index.txt#L1687) Skip current prompt
- [ ] [X107.5](roadmap/december-index.txt#L1688) Return to missed prompt
- [ ] [X107.6](roadmap/december-index.txt#L1689) Accept multiword answers · August [112 L3072-3074][r666]
- [ ] [X107.7](roadmap/december-index.txt#L1690) Show time earned
- [ ] [X107.8](roadmap/december-index.txt#L1691) Inspect rarity sample · August [1 L58-62][r672] [3 L150-154][r673] [74 L2276-2277][r674] [74 L2279-2284][r675] [E2 L7314-7317][r662]

### X108 · Guessing games

Check — Multiple valid answers are accepted under the displayed definition.

- [ ] [X108.1](roadmap/december-index.txt#L1694) Reveal silhouette clue · August [1 L58-62][r672]
- [ ] [X108.2](roadmap/december-index.txt#L1695) Reveal career path · August [1 L52-57][r676] [E2 L7309-7313][r677]
- [ ] [X108.3](roadmap/december-index.txt#L1696) Choose next clue
- [ ] [X108.4](roadmap/december-index.txt#L1697) Show direction arrows
- [ ] [X108.5](roadmap/december-index.txt#L1698) Compare age at cutoff · August [108 L3013-3015][r678]
- [ ] [X108.6](roadmap/december-index.txt#L1699) Track guesses left · August [E2 L7305-7308][r679]
- [ ] [X108.7](roadmap/december-index.txt#L1700) Hide friend spoilers
- [ ] [X108.8](roadmap/december-index.txt#L1701) View valid alternatives · August [106 L2986-2990][r471] [107 L2996-3000][r680]

### X109 · Grid and connections

Check — Shuffle leaves solution IDs unchanged.

- [ ] [X109.1](roadmap/december-index.txt#L1704) Shuffle tiles
- [ ] [X109.2](roadmap/december-index.txt#L1705) Deselect group
- [ ] [X109.3](roadmap/december-index.txt#L1706) Clear selection
- [ ] [X109.4](roadmap/december-index.txt#L1707) Show near miss · August [1 L52-57][r676] [E2 L7305-7308][r679] · [Partial](../src/test/hockeyGridReview.test.tsx) — Hockey Grid distinguishes missing row, column, neither and split namesake matches. Classic Soccer Grid recognizes a specific failed clue only from a matching record response. Check remaining grid and connections games.
- [ ] [X109.5](roadmap/december-index.txt#L1708) Inspect remaining lives
- [ ] [X109.6](roadmap/december-index.txt#L1709) Open category reasoning · [Partial](../src/test/gridAnswerReview.test.tsx) — Classic Soccer Grid and Hockey Grid explain the last ruling, both clues and the impact on guesses. Further work includes source evidence and category reasoning in Connections.
- [ ] [X109.7](roadmap/december-index.txt#L1710) Replay alternate puzzle · August [109 L3032-3035][r681]
- [ ] [X109.8](roadmap/december-index.txt#L1711) Challenge ambiguous grouping · August [107 L2996-3000][r680] [E2 L7305-7308][r679]

### X111 · Bracket games

Check — A changed winner clears dependent selections only.

- [ ] [X111.1](roadmap/december-index.txt#L1724) Seed by rank
- [ ] [X111.2](roadmap/december-index.txt#L1725) Blind randomize
- [ ] [X111.3](roadmap/december-index.txt#L1726) Lock entrants
- [ ] [X111.4](roadmap/december-index.txt#L1727) Zoom bracket
- [ ] [X111.5](roadmap/december-index.txt#L1728) Pick upset
- [ ] [X111.6](roadmap/december-index.txt#L1729) Compare friend bracket
- [ ] [X111.7](roadmap/december-index.txt#L1730) Inspect path to final
- [ ] [X111.8](roadmap/december-index.txt#L1731) Replay alternate branch

## Squad building, drafts and auction games

December [§2][r453] · [§13][r360]

August [69 · Universal draft engine][r546] · [70 · Sign the Player auction rework](MASTER-BUILD-SPEC-2026-08.md#L2188) · [75 · World XI](MASTER-BUILD-SPEC-2026-08.md#L2294) · [76 · Build Your XI](MASTER-BUILD-SPEC-2026-08.md#L2314) · [113 · Fantasy Draft UX](MASTER-BUILD-SPEC-2026-08.md#L3078) · [D101 · Universal draft engine UI][r547]

### D76 · Draft duel

- [ ] [D76.1](roadmap/december-index.txt#L561) Choose snake order · August [2 L95-100][r682] [3 L150-154][r673] [3 L155-158][r683] [4 L189-193][r684] [69 L2163-2171][r571] [B L4376-4385][r657] [E3 L7320-7324][r654] [P L7644-7648][r655]
- [ ] [D76.2](roadmap/december-index.txt#L562) Ban a category
- [ ] [D76.3](roadmap/december-index.txt#L563) Steal with preset limits
- [ ] [D76.4](roadmap/december-index.txt#L564) Hide local opponent picks
- [ ] [D76.5](roadmap/december-index.txt#L565) Sim head-to-head · August [70 L2200-2204][r685] [72 L2242-2245][r686]
- [ ] [D76.6](roadmap/december-index.txt#L566) Rematch with sides reversed

### X081 · Squad builder

Check — A shared item can belong to saved squads without being duplicated.

- [ ] [X081.1](roadmap/december-index.txt#L1424) Select formation
- [ ] [X081.2](roadmap/december-index.txt#L1425) Preview chemistry links · August [72 L2247-2252][r687] [76 L2322-2328][r369]
- [ ] [X081.3](roadmap/december-index.txt#L1426) Choose active coach
- [ ] [X081.4](roadmap/december-index.txt#L1427) Fill cheapest eligible bench
- [ ] [X081.5](roadmap/december-index.txt#L1428) Validate restrictions · August [75 L2296-2305][r688] [75 L2307-2310][r689] [76 L2316-2320][r690] [76 L2330-2331][r691] [D73 L5929-5937][r661] · [Partial](../scripts/simSquadDealTopic.mjs) — Squad Deal reserves an eligible player for every open slot before dealing cases and offers. All 73 playable offline combinations finished in both orders. World XI separates wide midfielders from wing-backs, checks verified roles and gives archive draws players from one market year. Validate restrictions separately for the shared card collection.
- [ ] [X081.6](roadmap/december-index.txt#L1429) Save themed lineup
- [ ] [X081.7](roadmap/december-index.txt#L1430) Duplicate squad
- [ ] [X081.8](roadmap/december-index.txt#L1431) Restore prior version

### X110 · Draft party

Check — An expired timer and manual pick cannot consume two slots.

- [ ] [X110.1](roadmap/december-index.txt#L1714) Choose hidden picks
- [ ] [X110.2](roadmap/december-index.txt#L1715) Set pick timer · August [D101 L6354-6358][r692] [D111 L6523-6530][r693]
- [ ] [X110.3](roadmap/december-index.txt#L1716) Allow one veto
- [ ] [X110.4](roadmap/december-index.txt#L1717) Set budget · August [69 L2175-2184][r694] [113 L3087-3088][r695] [D101 L6354-6358][r692] [D111 L6523-6530][r693]
- [ ] [X110.5](roadmap/december-index.txt#L1718) Auto-pick on timeout · August [D111 L6523-6530][r693]
- [ ] [X110.6](roadmap/december-index.txt#L1719) Review draft order · August [113 L3087-3088][r695]
- [ ] [X110.7](roadmap/december-index.txt#L1720) Compare judges
- [ ] [X110.8](roadmap/december-index.txt#L1721) Rotate first pick

## Conquest, rebuilds and strategy games

December [§2][r453] · [§27][r696]

August [65 · Conquest engine 2.0](MASTER-BUILD-SPEC-2026-08.md#L2052) · [66 · Conquest gameplay](MASTER-BUILD-SPEC-2026-08.md#L2088) · [67 · NBA / NFL / MLB / NHL Conquest](MASTER-BUILD-SPEC-2026-08.md#L2109) · [78 · Rebuild 2.0](MASTER-BUILD-SPEC-2026-08.md#L2352) · [79 · Rebuild loop](MASTER-BUILD-SPEC-2026-08.md#L2382) · [80 · Stadium Tycoon / Sports Empire][r634] · [81 · Sports Empire idle loop][r635] · [89 · Tower defense, athlete heroes](MASTER-BUILD-SPEC-2026-08.md#L2598) · [143 · New game idea: Manager Hot Seat](MASTER-BUILD-SPEC-2026-08.md#L3609) · [146 · New game idea: Franchise Rescue](MASTER-BUILD-SPEC-2026-08.md#L3645) · [147 · New game idea: Dynasty Killer](MASTER-BUILD-SPEC-2026-08.md#L3653) · [148 · New game idea: Sports Court](MASTER-BUILD-SPEC-2026-08.md#L3659) · [D106 · Conquest data model](MASTER-BUILD-SPEC-2026-08.md#L6437) · [D107 · Conquest map UI](MASTER-BUILD-SPEC-2026-08.md#L6457) · [D108 · Conquest map history](MASTER-BUILD-SPEC-2026-08.md#L6475) · [D109 · Conquest multiplayer](MASTER-BUILD-SPEC-2026-08.md#L6487) · [D114 · Tower defense architecture](MASTER-BUILD-SPEC-2026-08.md#L6561) · [D115 · Tower defense game loop](MASTER-BUILD-SPEC-2026-08.md#L6578) · [D116 · Sports Empire architecture][r636] · [D117 · Sports Empire economy][r637]

### D80 · Challenges

- [ ] [D80.1](roadmap/december-index.txt#L589) Create budget rebuild · August [79 L2384-2387][r697] [79 L2402-2405][r698] [D149 L7108-7113][r699]
- [ ] [D80.2](roadmap/december-index.txt#L590) Try academy-only season · August [D149 L7108-7113][r699]
- [ ] [D80.3](roadmap/december-index.txt#L591) Escape last-place scenario · August [146 L3647-3649][r700]
- [ ] [D80.4](roadmap/december-index.txt#L592) Set one-club career
- [ ] [D80.5](roadmap/december-index.txt#L593) Share rules and seed · August [2 L88-94][r701] [160 L3865-3870][r702] [162 L3915-3917][r703] [174 L4141-4148][r704] [D122 L6687-6695][r705] [D162 L7263-7268][r706] [O L7601-7607][r707]
- [ ] [D80.6](roadmap/december-index.txt#L594) Compare equal-settings results · August [138 L3545-3550][r708] [139 L3564-3566][r709] [Q L7671-7675][r71]

## Arcade and party games

December [§2][r453] · [§10][r217]

August [82 · Interactive sports arcade engine][r219] · [83 · Soccer arcade flagship](MASTER-BUILD-SPEC-2026-08.md#L2496) · [84 · Basketball arcade][r568] · [85 · Football arcade][r572] · [86 · Baseball arcade][r590] · [87 · Hockey arcade][r597] · [88 · Sports Party](MASTER-BUILD-SPEC-2026-08.md#L2576) · [D113 · Sports party architecture](MASTER-BUILD-SPEC-2026-08.md#L6548) · [167 · Definition of Done, Interactive Game][r710]

### X086 · Solo circuit

Check — Disconnect recovery returns to the same encounter.

- [ ] [X086.1](roadmap/december-index.txt#L1474) Pick difficulty
- [ ] [X086.2](roadmap/december-index.txt#L1475) Choose branching opponent
- [ ] [X086.3](roadmap/december-index.txt#L1476) Earn bonus objective
- [ ] [X086.4](roadmap/december-index.txt#L1477) Protect run with earned retry
- [ ] [X086.5](roadmap/december-index.txt#L1478) Preview reward tier
- [ ] [X086.6](roadmap/december-index.txt#L1479) Play boss lineup
- [ ] [X086.7](roadmap/december-index.txt#L1480) Bank winnings
- [ ] [X086.8](roadmap/december-index.txt#L1481) Start tougher bracket

## Cards, collections and economy

December [§2][r453] · [§29][r2]

August [73 · Player Stock Market](MASTER-BUILD-SPEC-2026-08.md#L2256) · [98 · Card art system](MASTER-BUILD-SPEC-2026-08.md#L2789) · [99 · Sports Bingo + Draft + Cards shared data][r648] · [132 · Virtual economy](MASTER-BUILD-SPEC-2026-08.md#L3435) · [133 · No pay-to-win core leaderboard](MASTER-BUILD-SPEC-2026-08.md#L3455) · [D102 · Card engine](MASTER-BUILD-SPEC-2026-08.md#L6374) · [D103 · Pack engine](MASTER-BUILD-SPEC-2026-08.md#L6395) · [D104 · Pack animation](MASTER-BUILD-SPEC-2026-08.md#L6407)

### D79 · Collection

- [ ] [D79.1](roadmap/december-index.txt#L582) Earn club pennants
- [ ] [D79.2](roadmap/december-index.txt#L583) Display rare feats · August [1 L70-71][r711] [16 L734-741][r712] [137 L3532-3533][r713] [173 L4125-4135][r714] [I L7437-7443][r715]
- [ ] [D79.3](roadmap/december-index.txt#L584) Collect position mastery stamps
- [ ] [D79.4](roadmap/december-index.txt#L585) Pin favorite season · August [1 L70-71][r711]
- [ ] [D79.5](roadmap/december-index.txt#L586) Unlock original themes
- [ ] [D79.6](roadmap/december-index.txt#L587) Review missing achievements · August [4 L168-176][r91] [11 L562-563][r716] [13 L636-644][r717] [16 L725-733][r718] [16 L742-745][r719] [16 L747-756][r720] [20 L884-887][r721] [125 L3296-3301][r722] [162 L3915-3917][r703] [173 L4125-4135][r714] [B L4304-4307][r54] [D8 L4707-4715][r78] [D157 L7199-7207][r723]

### X080 · Collection binder

Check — An equipped card cannot disappear in a bulk exchange.

- [ ] [X080.1](roadmap/december-index.txt#L1414) Sort by acquisition
- [ ] [X080.2](roadmap/december-index.txt#L1415) Filter by edition · August [98 L2791-2797][r724] [99 L2820-2826][r725] [D102 L6376-6384][r726]
- [ ] [X080.3](roadmap/december-index.txt#L1416) Show duplicates · August [D102 L6386-6389][r727]
- [ ] [X080.4](roadmap/december-index.txt#L1417) Mark favorite
- [ ] [X080.5](roadmap/december-index.txt#L1418) Exclude locked items
- [ ] [X080.6](roadmap/december-index.txt#L1419) Preview upgrade history
- [ ] [X080.7](roadmap/december-index.txt#L1420) Compare owned versions · August [98 L2799-2806][r728] [99 L2820-2826][r725] [D102 L6376-6384][r726]
- [ ] [X080.8](roadmap/december-index.txt#L1421) See acquisition source · August [2 L95-100][r682] [4 L189-193][r684] [D102 L6386-6389][r727]

### X082 · Earned rewards

Check — Use earned in-game rewards with exactly-once claims and no paid random purchases.

- [ ] [X082.1](roadmap/december-index.txt#L1434) Preview reward choices · August [24 L997-1003][r729]
- [ ] [X082.2](roadmap/december-index.txt#L1435) Open earned bundle · August [81 L2454-2462][r730] [97 L2776-2781][r731] [98 L2808-2812][r732] [D1 L4535-4544][r733]
- [ ] [X082.3](roadmap/december-index.txt#L1436) Skip reveal · August [97 L2776-2781][r731] [98 L2808-2812][r732]
- [ ] [X082.4](roadmap/december-index.txt#L1437) Resolve duplicate
- [ ] [X082.5](roadmap/december-index.txt#L1438) Choose alternate reward
- [ ] [X082.6](roadmap/december-index.txt#L1439) Claim objective group · August [81 L2454-2462][r730]
- [ ] [X082.7](roadmap/december-index.txt#L1440) Inspect reward log · August [D1 L4535-4544][r733]
- [ ] [X082.8](roadmap/december-index.txt#L1441) Recover interrupted claim · August [81 L2454-2462][r730]

### X083 · Upgrade paths

Check — A partially complete upgrade survives device reload.

- [ ] [X083.1](roadmap/december-index.txt#L1444) Check eligible items
- [ ] [X083.2](roadmap/december-index.txt#L1445) Preview final attributes
- [ ] [X083.3](roadmap/december-index.txt#L1446) Choose branch
- [ ] [X083.4](roadmap/december-index.txt#L1447) Track objective stage
- [ ] [X083.5](roadmap/december-index.txt#L1448) Pause progress
- [ ] [X083.6](roadmap/december-index.txt#L1449) Inspect expiry policy
- [ ] [X083.7](roadmap/december-index.txt#L1450) Compare cosmetic variants · August [24 L997-1003][r729]
- [ ] [X083.8](roadmap/december-index.txt#L1451) Claim evolved item · August [D1 L4535-4544][r733]

### X084 · Exchange desk

Check — Confirmation cannot consume a newly locked asset.

- [ ] [X084.1](roadmap/december-index.txt#L1454) Select recipe
- [ ] [X084.2](roadmap/december-index.txt#L1455) Auto-fill unprotected items
- [ ] [X084.3](roadmap/december-index.txt#L1456) Inspect opportunity cost
- [ ] [X084.4](roadmap/december-index.txt#L1457) Exclude starters
- [ ] [X084.5](roadmap/december-index.txt#L1458) Preview missing requirements
- [ ] [X084.6](roadmap/december-index.txt#L1459) Save unfinished set
- [ ] [X084.7](roadmap/december-index.txt#L1460) Confirm exact items spent
- [ ] [X084.8](roadmap/december-index.txt#L1461) View receipt

### X085 · Fictional market

Check — Escrow prevents double ownership and all value stays inside the game.

- [ ] [X085.1](roadmap/december-index.txt#L1464) Set watch price
- [ ] [X085.2](roadmap/december-index.txt#L1465) Place in-game bid
- [ ] [X085.3](roadmap/december-index.txt#L1466) Set buy-now price
- [ ] [X085.4](roadmap/december-index.txt#L1467) Filter expiring listings
- [ ] [X085.5](roadmap/december-index.txt#L1468) Review fees
- [ ] [X085.6](roadmap/december-index.txt#L1469) Relist unsold item
- [ ] [X085.7](roadmap/december-index.txt#L1470) Check completed sales
- [ ] [X085.8](roadmap/december-index.txt#L1471) Claim returns

## Daily challenges, scores and cross-mode progress

December [§2][r453] · [§6][r43] · [§28][r1]

August [14 · Ball IQ](MASTER-BUILD-SPEC-2026-08.md#L670) · [15 · Streak system](MASTER-BUILD-SPEC-2026-08.md#L696) · [16 · Achievement system](MASTER-BUILD-SPEC-2026-08.md#L723) · [103 · Daily game engine](MASTER-BUILD-SPEC-2026-08.md#L2900) · [104 · Global leaderboard](MASTER-BUILD-SPEC-2026-08.md#L2920) · [105 · Point system](MASTER-BUILD-SPEC-2026-08.md#L2946) · [136 · Seasonal platform](MASTER-BUILD-SPEC-2026-08.md#L3508) · [137 · DoUKnowBall Hall of Fame][r199] · [173 · The Meta-Game][r734] · [D4 · Example Game Result Table][r735] · [D5 · Leaderboard Architecture](MASTER-BUILD-SPEC-2026-08.md#L4641) · [D6 · Score Normalization](MASTER-BUILD-SPEC-2026-08.md#L4666) · [D7 · XP vs Score](MASTER-BUILD-SPEC-2026-08.md#L4685) · [D13 · Daily Puzzle Generation](MASTER-BUILD-SPEC-2026-08.md#L4830) · [D14 · Puzzle Generation Tests](MASTER-BUILD-SPEC-2026-08.md#L4845) · [D137 · QA test matrix for leaderboards][r736]

### D77 · Daily and endless

- [ ] [D77.1][r737] Play dated seed · August [1 L64-65][r668] [2 L88-94][r701] [4 L177-183][r738] [11 L534-539][r739] [17 L762-770][r740] [18 L808-813][r741] [74 L2286-2290][r742] [103 L2902-2907][r743] [103 L2908-2914][r744] [138 L3542-3544][r461] [153 L3717-3718][r50] [157 L3782-3784][r745] [168 L4020-4027][r746] [B L4320-4325][r55] [D1 L4495-4506][r747] [D4 L4619-4627][r748] [D8 L4716-4720][r19] [D13 L4832-4836][r749] [D13 L4837-4839][r750] [D45 L5475-5480][r543] [D137 L6933-6939][r751] [D152 L7148-7152][r60]
- [ ] [D77.2](roadmap/december-index.txt#L569) Practice archived rounds · August [103 L2916][r752] [D13 L4840-4841][r753]
- [ ] [D77.3](roadmap/december-index.txt#L570) Select endless difficulty · August [17 L762-770][r740] [18 L808-813][r741] [103 L2916][r752] [106 L2981-2985][r470] [106 L2986-2990][r471] [109 L3032-3035][r681]
- [ ] [D77.4](roadmap/december-index.txt#L571) Take an untimed run
- [ ] [D77.5](roadmap/december-index.txt#L572) Resume interrupted round · August [103 L2908-2914][r744] [157 L3786-3789][r754] [D15 L4864-4869][r755] [D134 L6876-6879][r58] [D152 L7148-7152][r60]
- [ ] [D77.6](roadmap/december-index.txt#L573) View personal streak calendar · August [1 L64-65][r668] [2 L88-94][r701] [11 L562-563][r716] [13 L621-625][r756] [13 L666][r757] [15 L698-704][r758] [15 L705-706][r759] [15 L708-711][r760] [15 L713-719][r514] [16 L725-733][r718] [125 L3296-3301][r722] [137 L3527-3531][r761] [153 L3720-3726][r51] [173 L4115-4124][r762] [D3 L4602-4611][r469]

### D78 · Cross-mode

- [ ] [D78.1][r763] Turn a lineup into exhibition · August [72 L2242-2245][r686]
- [ ] [D78.2](roadmap/december-index.txt#L576) Import a career athlete into sandbox
- [ ] [D78.3](roadmap/december-index.txt#L577) Replay historic save moment
- [ ] [D78.4](roadmap/december-index.txt#L578) Take over a struggling AI club in a copy
- [ ] [D78.5](roadmap/december-index.txt#L579) Play trivia about own save · August [107 L2996-3000][r680] · [Partial](../src/test/soccerPhoneQuiz.test.tsx) — In Soccer Career, play three questions about your own save, switch languages after a choice and review the result. Check the reward and reopen the save. Shared scoring records cannot create another correct option. Other sports still need review.
- [ ] [D78.6](roadmap/december-index.txt#L580) Follow a graduate into pro career · August [91 L2655-2660][r764] [91 L2662-2664][r765] [91 L2666][r766]

### X090 · Season ladder

Check — Unranked matches cannot change ladder placement.

- [ ] [X090.1](roadmap/december-index.txt#L1514) Inspect placement progress · August [136 L3510-3514][r767]
- [ ] [X090.2](roadmap/december-index.txt#L1515) Choose ranked or casual
- [ ] [X090.3](roadmap/december-index.txt#L1516) View promotion conditions
- [ ] [X090.4](roadmap/december-index.txt#L1517) Track remaining fixtures
- [ ] [X090.5](roadmap/december-index.txt#L1518) Check tiebreak
- [ ] [X090.6](roadmap/december-index.txt#L1519) Read season reset policy
- [ ] [X090.7](roadmap/december-index.txt#L1520) Inspect previous finishes · August [136 L3521][r768]
- [ ] [X090.8](roadmap/december-index.txt#L1521) Claim cosmetic banner · August [D120 L6663-6670][r769]

## Custom worlds, community tools and safety

December [§27][r696] · [§29][r2]

August [119 · Legal / rights safeguards][r770] · [121 · AI usage policy][r771] · [130 · Security][r772] · [131 · Anti-cheat][r773] · [D52 · Moderation system](MASTER-BUILD-SPEC-2026-08.md#L5589) · [D53 · Reserved names](MASTER-BUILD-SPEC-2026-08.md#L5610) · [D78 · Custom league and god mode](MASTER-BUILD-SPEC-2026-08.md#L5991) · [D112 · Chat safety][r774]

### D81 · Commissioner

- [ ] [D81.1](roadmap/december-index.txt#L596) Create fictional league · August [3 L121-126][r90] [D78 L6003-6007][r775] [P L7633-7638][r299]
- [ ] [D81.2](roadmap/december-index.txt#L597) Choose schedule format · August [64 L2048][r776] [D78 L5993-5996][r777]
- [ ] [D81.3](roadmap/december-index.txt#L598) Edit draft order
- [ ] [D81.4](roadmap/december-index.txt#L599) Expand league · August [64 L2048][r776] [D78 L5993-5996][r777]
- [ ] [D81.5](roadmap/december-index.txt#L600) Realign divisions · August [3 L121-126][r90] [D78 L5993-5996][r777] · [Partial](../src/test/clubManagerHistoricEditor.test.ts) — Swap eligible clubs between leagues in the current and four historical editions. Check league sizes, invalid memberships, the board rankings, all home and away fixtures, other tables and the following summer. Wider commissioner rules remain.
- [ ] [D81.6](roadmap/december-index.txt#L601) Validate custom playoffs

### X087 · Competition formats

Check — Odd team counts advance without phantom losses.

- [ ] [X087.1](roadmap/december-index.txt#L1484) Choose round robin
- [ ] [X087.2](roadmap/december-index.txt#L1485) Create knockout
- [ ] [X087.3](roadmap/december-index.txt#L1486) Seed double elimination
- [ ] [X087.4](roadmap/december-index.txt#L1487) Set best-of series
- [ ] [X087.5](roadmap/december-index.txt#L1488) Choose Swiss rounds
- [ ] [X087.6](roadmap/december-index.txt#L1489) Set byes
- [ ] [X087.7](roadmap/december-index.txt#L1490) Randomize draw
- [ ] [X087.8](roadmap/december-index.txt#L1491) Sim neutral fixtures

### X112 · Rule editor

Check — A rules change cannot silently invalidate an existing save.

- [ ] [X112.1](roadmap/december-index.txt#L1734) Clone preset
- [ ] [X112.2](roadmap/december-index.txt#L1735) Set roster limits · August [69 L2173][r778]
- [ ] [X112.3](roadmap/december-index.txt#L1736) Choose scoring edition · August [D12 L4824-4826][r779] [D78 L5997-6001][r780]
- [ ] [X112.4](roadmap/december-index.txt#L1737) Edit promotion slots · August [D78 L5997-6001][r780]
- [ ] [X112.5](roadmap/december-index.txt#L1738) Set season length · August [64 L2048][r776] [171 L4093][r781] [C L4432-4439][r782]
- [ ] [X112.6](roadmap/december-index.txt#L1739) Check impossible pairings · August [171 L4089-4091][r783] [D93 L6235][r784] · [Partial](../src/lib/clubManagerMembership.ts) — Reject a division with the wrong size, mixed editions, missing clubs and duplicate members. Still need full custom format and calendar validation.
- [ ] [X112.7](roadmap/december-index.txt#L1740) Run test season · August [171 L4089-4091][r783] [C L4432-4439][r782]
- [ ] [X112.8](roadmap/december-index.txt#L1741) Save version · August [6 L326-333][r262] [D12 L4817-4822][r785] [D100 L6344-6348][r786]

### X113 · Content editor

Check — Invalid rows are reported with recoverable line references.

- [ ] [X113.1](roadmap/december-index.txt#L1744) Create fictional athlete · August [119 L3187][r787]
- [ ] [X113.2](roadmap/december-index.txt#L1745) Bulk edit by team · August [D78 L6003-6007][r775]
- [ ] [X113.3](roadmap/december-index.txt#L1746) Preview import errors · August [B L4309-4318][r524] [D18 L4913-4917][r788]
- [ ] [X113.4](roadmap/december-index.txt#L1747) Map duplicate identities · August [6 L253-264][r789] [D2 L4569-4572][r790] [D18 L4913-4917][r788]
- [ ] [X113.5](roadmap/december-index.txt#L1748) Design original uniform
- [ ] [X113.6](roadmap/december-index.txt#L1749) Set contrast fallback
- [ ] [X113.7](roadmap/december-index.txt#L1750) Manage roster versions · August [4 L177-183][r738] [6 L302-308][r209] [6 L334-337][r263] [26 L1062][r791] [117 L3140-3145][r265] [155 L3751-3757][r464] [171 L4084-4087][r523] [B L4309-4318][r524] [D1 L4489-4493][r269] [D2 L4569-4572][r790] [D18 L4918-4923][r792] [D20 L4952-4955][r271] [D136 L6920-6927][r277] [P L7633-7638][r299]
- [ ] [X113.8](roadmap/december-index.txt#L1751) Export private pack

### X114 · Challenge creator

Check — A changed route receives a separate leaderboard.

- [ ] [X114.1](roadmap/december-index.txt#L1754) Place checkpoints
- [ ] [X114.2](roadmap/december-index.txt#L1755) Set time limit · August [134 L3473-3478][r793]
- [ ] [X114.3](roadmap/december-index.txt#L1756) Choose eligible equipment
- [ ] [X114.4](roadmap/december-index.txt#L1757) Test route
- [ ] [X114.5](roadmap/december-index.txt#L1758) Require creator completion
- [ ] [X114.6](roadmap/december-index.txt#L1759) Add accessible text cues
- [ ] [X114.7](roadmap/december-index.txt#L1760) Preview challenge code
- [ ] [X114.8](roadmap/december-index.txt#L1761) Retire published version

### X115 · Community safety

Check — Blocking removes the affected interactions across linked views.

- [ ] [X115.1](roadmap/december-index.txt#L1764) Choose private profile · August [0 L30-33][r794] [101 L2870-2875][r795] [102 L2896][r796] [104 L2929-2933][r797] [B L4387-4395][r26] [D1 L4465-4476][r468] [D54 L5634-5639][r798]
- [ ] [X115.2](roadmap/december-index.txt#L1765) Restrict invitations
- [ ] [X115.3](roadmap/december-index.txt#L1766) Mute opponent · August [D54 L5634-5639][r798] [D112 L6536-6539][r799]
- [ ] [X115.4](roadmap/december-index.txt#L1767) Block contact · August [D54 L5627-5632][r800] [D55 L5645-5649][r801] [D112 L6536-6539][r799] [D137 L6940-6943][r802]
- [ ] [X115.5](roadmap/december-index.txt#L1768) Report content · August [0 L30-33][r794] [12 L602-605][r803] [122 L3236][r804] [B L4387-4395][r26] [D52 L5591-5598][r805] [D112 L6536-6539][r799] [D127 L6763-6766][r806]
- [ ] [X115.6](roadmap/december-index.txt#L1769) Hide user creations
- [ ] [X115.7](roadmap/december-index.txt#L1770) Request review · August [122 L3236][r804] [131 L3430-3431][r807] [D52 L5600-5606][r808] [D163 L7284-7286][r38]
- [ ] [X115.8](roadmap/december-index.txt#L1771) See moderation outcome · August [12 L602-605][r803] [122 L3236][r804] [D1 L4556-4563][r41] [D52 L5600-5606][r808] [D127 L6763-6766][r806]

## Multiplayer, friends, identity and sharing

December [§27][r696] · [§29][r2]

August [12 · User identity system (usernames)](MASTER-BUILD-SPEC-2026-08.md#L574) · [13 · Profile system][r516] · [90 · Multiplayer private rooms](MASTER-BUILD-SPEC-2026-08.md#L2626) · [101 · Social layer](MASTER-BUILD-SPEC-2026-08.md#L2857) · [102 · Share cards](MASTER-BUILD-SPEC-2026-08.md#L2879) · [134 · Social challenges](MASTER-BUILD-SPEC-2026-08.md#L3471) · [135 · Private leagues](MASTER-BUILD-SPEC-2026-08.md#L3487) · [138 · Daily social event](MASTER-BUILD-SPEC-2026-08.md#L3540) · [D3 · Example User Table][r809] · [D54 · Friend system](MASTER-BUILD-SPEC-2026-08.md#L5625) · [D55 · Blocking](MASTER-BUILD-SPEC-2026-08.md#L5643) · [D56 · Notification system](MASTER-BUILD-SPEC-2026-08.md#L5653) · [D110 · Private room architecture](MASTER-BUILD-SPEC-2026-08.md#L6503) · [D111 · Multiplayer anti-cheat](MASTER-BUILD-SPEC-2026-08.md#L6521) · [D112 · Chat safety][r774] · [D119 · Animated profile](MASTER-BUILD-SPEC-2026-08.md#L6648) · [D120 · Profile cosmetics](MASTER-BUILD-SPEC-2026-08.md#L6661) · [D121 · Sharing](MASTER-BUILD-SPEC-2026-08.md#L6674) · [D122 · Invite flow](MASTER-BUILD-SPEC-2026-08.md#L6685) · [D123 · Friend leaderboard](MASTER-BUILD-SPEC-2026-08.md#L6699) · [D126 · Notification preferences](MASTER-BUILD-SPEC-2026-08.md#L6739) · [J · Social result copy](MASTER-BUILD-SPEC-2026-08.md#L7458)

### D82 · Friends

- [ ] [D82.1](roadmap/december-index.txt#L603) Invite private league · August [20 L884-887][r721] [90 L2628-2634][r810] [101 L2865-2868][r437] [135 L3497][r811] [160 L3865-3870][r702] [163 L3923-3928][r812] [178 L4236-4240][r53] [D1 L4524-4533][r813] [D162 L7263-7268][r706]
- [ ] [D82.2](roadmap/december-index.txt#L604) Set advance deadline · August [90 L2648-2649][r814]
- [ ] [D82.3](roadmap/december-index.txt#L605) Assign commissioner permissions · August [90 L2628-2634][r810]
- [ ] [D82.4](roadmap/december-index.txt#L606) Mark ready · August [90 L2648-2649][r814]
- [ ] [D82.5](roadmap/december-index.txt#L607) Delegate absence · August [90 L2648-2649][r814]
- [ ] [D82.6](roadmap/december-index.txt#L608) Review transaction log

### X088 · Club identity

Check — A member leaving cannot remove club-owned progress.

- [ ] [X088.1](roadmap/december-index.txt#L1494) Name club
- [ ] [X088.2](roadmap/december-index.txt#L1495) Choose original crest components
- [ ] [X088.3](roadmap/december-index.txt#L1496) Set kit colors
- [ ] [X088.4](roadmap/december-index.txt#L1497) Assign captain
- [ ] [X088.5](roadmap/december-index.txt#L1498) Appoint recruiter
- [ ] [X088.6](roadmap/december-index.txt#L1499) Set membership type
- [ ] [X088.7](roadmap/december-index.txt#L1500) Choose home region
- [ ] [X088.8](roadmap/december-index.txt#L1501) Preview club page

### X089 · Club sessions

Check — A disconnected player and replacement never control the same slot.

- [ ] [X089.1](roadmap/december-index.txt#L1504) Reserve position
- [ ] [X089.2](roadmap/december-index.txt#L1505) Signal ready
- [ ] [X089.3](roadmap/december-index.txt#L1506) Fill vacant roles with AI
- [ ] [X089.4](roadmap/december-index.txt#L1507) Assign set pieces
- [ ] [X089.5](roadmap/december-index.txt#L1508) Change formation before lock
- [ ] [X089.6](roadmap/december-index.txt#L1509) Invite substitute
- [ ] [X089.7](roadmap/december-index.txt#L1510) Reconnect to role
- [ ] [X089.8](roadmap/december-index.txt#L1511) Review contribution

### X091 · Cooperative play

Check — A host disconnect preserves the result and removes stale invites.

- [ ] [X091.1](roadmap/december-index.txt#L1524) Create private lobby · August [90 L2628-2634][r810] [160 L3865-3870][r702] [B L4376-4385][r657] [D110 L6505-6512][r815]
- [ ] [X091.2](roadmap/december-index.txt#L1525) Share expiring code · August [90 L2628-2634][r810] [D110 L6505-6512][r815] [D110 L6513-6517][r816]
- [ ] [X091.3](roadmap/december-index.txt#L1526) Choose side · August [90 L2628-2634][r810]
- [ ] [X091.4](roadmap/december-index.txt#L1527) Set input delay preference
- [ ] [X091.5](roadmap/december-index.txt#L1528) Agree to pause
- [ ] [X091.6](roadmap/december-index.txt#L1529) Request rematch
- [ ] [X091.7](roadmap/december-index.txt#L1530) Transfer host
- [ ] [X091.8](roadmap/december-index.txt#L1531) Report abandoned session

## Data, historical coverage, licensing and privacy

December [§6][r43] · [§29][r2]

August [7 · Data quality system](MASTER-BUILD-SPEC-2026-08.md#L360) · [117 · Historical era architecture][r410] · [118 · Real-time data vs simulation data](MASTER-BUILD-SPEC-2026-08.md#L3155) · [119 · Legal / rights safeguards][r770] · [120 · Player likeness / avatar strategy][r87] · [121 · AI usage policy][r771] · [130 · Security][r772] · [154 · Data refresh pipeline](MASTER-BUILD-SPEC-2026-08.md#L3730) · [155 · Historical football database](MASTER-BUILD-SPEC-2026-08.md#L3749) · [156 · Current sports database](MASTER-BUILD-SPEC-2026-08.md#L3767) · [171 · External-Fact Verification Rule][r817] · [C · Sources / Current-Fact References](MASTER-BUILD-SPEC-2026-08.md#L4422) · [D18 · Sports Data Import Pipeline](MASTER-BUILD-SPEC-2026-08.md#L4911) · [D19 · Data Diff View](MASTER-BUILD-SPEC-2026-08.md#L4934) · [D20 · Historical Snapshot Rule](MASTER-BUILD-SPEC-2026-08.md#L4945) · [D72 · Player position compatibility][r362] · [D73 · Player eligibility][r363] · [D74 · Current era roster policy](MASTER-BUILD-SPEC-2026-08.md#L5941) · [D75 · Sports data fallbacks](MASTER-BUILD-SPEC-2026-08.md#L5952) · [D127 · Legal/safety checkpoints](MASTER-BUILD-SPEC-2026-08.md#L6757) · [D128 · Rights-aware asset pipeline](MASTER-BUILD-SPEC-2026-08.md#L6772) · [D129 · Brand safety](MASTER-BUILD-SPEC-2026-08.md#L6785) · [D130 · Safer real-person game design](MASTER-BUILD-SPEC-2026-08.md#L6798) · [D136 · QA test matrix for historical modes][r818]

## Search visibility, analytics, ads and live ticker

December [§26][r218] · [§28][r1] · [§29][r2]

August [9 · Live sports ticker](MASTER-BUILD-SPEC-2026-08.md#L419) · [20 · Analytics](MASTER-BUILD-SPEC-2026-08.md#L866) · [21 · SEO / indexing page clusters](MASTER-BUILD-SPEC-2026-08.md#L901) · [22 · Indexing audit](MASTER-BUILD-SPEC-2026-08.md#L936) · [23 · AdSense / ad safety](MASTER-BUILD-SPEC-2026-08.md#L958) · [24 · Casino decision](MASTER-BUILD-SPEC-2026-08.md#L986) · [115 · Sports ticker + game pages](MASTER-BUILD-SPEC-2026-08.md#L3109) · [158 · Observability](MASTER-BUILD-SPEC-2026-08.md#L3793) · [172 · Google / Ads / Search Rule of Thumb][r819] · [D43 · Ticker source of truth](MASTER-BUILD-SPEC-2026-08.md#L5449) · [D44 · Live ticker failure modes](MASTER-BUILD-SPEC-2026-08.md#L5459) · [D46 · Game page SEO template](MASTER-BUILD-SPEC-2026-08.md#L5489) · [D47 · Structured data](MASTER-BUILD-SPEC-2026-08.md#L5511) · [D48 · Internal linking](MASTER-BUILD-SPEC-2026-08.md#L5524) · [D60 · Analytics dashboard](MASTER-BUILD-SPEC-2026-08.md#L5718) · [D61 · Flagship game KPIs](MASTER-BUILD-SPEC-2026-08.md#L5745) · [D62 · Game experimentation](MASTER-BUILD-SPEC-2026-08.md#L5767) · [D138 · QA test matrix for ticker][r820] · [D139 · QA test matrix for ads][r821] · [D140 · QA test matrix for SEO][r822]

## Architecture, platform security and validation

December [§4][r537] · [§6][r43] · [§29][r2]

August [4 · Development strategy: reusable engines][r538] · [5 · Repository-first execution rule][r823] · [6 · Shared data model (player, team, league, season, competition)][r539] · [130 · Security][r772] · [131 · Anti-cheat][r773] · [D1 · Domain Model Overview][r541] · [D2 · Database Design Principles][r44] · [D3 · Example User Table][r809] · [D4 · Example Game Result Table][r735] · [D8 · API Layer](MASTER-BUILD-SPEC-2026-08.md#L4705) · [D9 · Server Authoritative Game Flow](MASTER-BUILD-SPEC-2026-08.md#L4741) · [D10 · Feature Flags](MASTER-BUILD-SPEC-2026-08.md#L4763) · [D11 · Game Registry][r455] · [D12 · Game Versioning](MASTER-BUILD-SPEC-2026-08.md#L4815) · [D146 · Fix the root shared component](MASTER-BUILD-SPEC-2026-08.md#L7066)

## Product direction, coverage and sequencing

December [§1](roadmap/december-index.txt#L1) · [§2][r453] · [§3][r42] · [§30](roadmap/december-index.txt#L30) · [§31](roadmap/december-index.txt#L31) · [§32](roadmap/december-index.txt#L32) · [§33](roadmap/december-index.txt#L33) · [§35](roadmap/december-index.txt#L35)

August [0 · Executive directive and non-negotiable principles](MASTER-BUILD-SPEC-2026-08.md#L8) · [1 · Product vision and layers](MASTER-BUILD-SPEC-2026-08.md#L41) · [2 · Product north star](MASTER-BUILD-SPEC-2026-08.md#L78) · [3 · Current-product baseline and owner pain points](MASTER-BUILD-SPEC-2026-08.md#L109) · [4 · Development strategy: reusable engines][r538] · [5 · Repository-first execution rule][r823] · [92 · Game deprecation policy](MASTER-BUILD-SPEC-2026-08.md#L2670) · [160 · Product priority matrix](MASTER-BUILD-SPEC-2026-08.md#L3833) · [161 · 90-day build target](MASTER-BUILD-SPEC-2026-08.md#L3880) · [162 · 6-Month Target](MASTER-BUILD-SPEC-2026-08.md#L3907) · [163 · 12-Month Target](MASTER-BUILD-SPEC-2026-08.md#L3921) · [164 · Greatest Website Ever Quality Bar][r824] · [169 · Product Philosophy](MASTER-BUILD-SPEC-2026-08.md#L4039) · [170 · Competitor Inspiration Rule](MASTER-BUILD-SPEC-2026-08.md#L4059) · [171 · External-Fact Verification Rule][r817] · [172 · Google / Ads / Search Rule of Thumb][r819] · [173 · The Meta-Game][r734] · [174 · The Sports Life Loop][r610] · [175 · The Biggest Product Opportunity](MASTER-BUILD-SPEC-2026-08.md#L4161) · [176 · Game Portfolio Strategy](MASTER-BUILD-SPEC-2026-08.md#L4182) · [177 · Final Vision](MASTER-BUILD-SPEC-2026-08.md#L4206) · [178 · Final Instruction to Claude Code](MASTER-BUILD-SPEC-2026-08.md#L4224) · [A · Owner's Priority Phrases Translated](MASTER-BUILD-SPEC-2026-08.md#L4261) · [B · Master Checklist](MASTER-BUILD-SPEC-2026-08.md#L4295) · [END · End of Master Specification (changelog, status)](MASTER-BUILD-SPEC-2026-08.md#L4452) · [D157 · First milestone: platform shell](MASTER-BUILD-SPEC-2026-08.md#L7197) · [D158 · Second milestone: Club Manager](MASTER-BUILD-SPEC-2026-08.md#L7218) · [D159 · Third milestone: Soccer Career](MASTER-BUILD-SPEC-2026-08.md#L7237) · [D160 · Fourth milestone: shared engines](MASTER-BUILD-SPEC-2026-08.md#L7243) · [D161 · Fifth milestone: expansion][r607] · [D162 · Sixth milestone: personalization and social](MASTER-BUILD-SPEC-2026-08.md#L7261) · [D163 · Final product quality gate](MASTER-BUILD-SPEC-2026-08.md#L7272) · [E1 · Games to retire/rework](MASTER-BUILD-SPEC-2026-08.md#L7292) · [E2 · Games to maintain/expand](MASTER-BUILD-SPEC-2026-08.md#L7304) · [E3 · New flagship candidates](MASTER-BUILD-SPEC-2026-08.md#L7319) · [K · Implementation order by reusability](MASTER-BUILD-SPEC-2026-08.md#L7481) · [L · Claude Code operating instructions](MASTER-BUILD-SPEC-2026-08.md#L7497) · [M · AI coding agent rules](MASTER-BUILD-SPEC-2026-08.md#L7538) · [O · Success definition](MASTER-BUILD-SPEC-2026-08.md#L7589) · [P · Owner's feature translation matrix](MASTER-BUILD-SPEC-2026-08.md#L7625) · [Q · Final build commandment](MASTER-BUILD-SPEC-2026-08.md#L7661)

## Quality, balance and release safeguards

December [§28][r1] · [§29][r2] · [§34](roadmap/december-index.txt#L34)

August [124 · Testing strategy](MASTER-BUILD-SPEC-2026-08.md#L3271) · [125 · Core acceptance tests](MASTER-BUILD-SPEC-2026-08.md#L3294) · [126 · Performance acceptance][r532] · [127 · Error handling][r475] · [159 · Release process](MASTER-BUILD-SPEC-2026-08.md#L3813) · [164 · Greatest Website Ever Quality Bar][r824] · [165 · Definition of Done, Game](MASTER-BUILD-SPEC-2026-08.md#L3956) · [166 · Definition of Done, Simulation][r540] · [167 · Definition of Done, Interactive Game][r710] · [168 · Regression Test List](MASTER-BUILD-SPEC-2026-08.md#L4018) · [D131 · Game design scorecard](MASTER-BUILD-SPEC-2026-08.md#L6808) · [D132 · Feature review](MASTER-BUILD-SPEC-2026-08.md#L6828) · [D133 · Bug priority][r3] · [D134 · QA test matrix for games](MASTER-BUILD-SPEC-2026-08.md#L6866) · [D135 · QA test matrix for simulations](MASTER-BUILD-SPEC-2026-08.md#L6888) · [D136 · QA test matrix for historical modes][r818] · [D137 · QA test matrix for leaderboards][r736] · [D138 · QA test matrix for ticker][r820] · [D139 · QA test matrix for ads][r821] · [D140 · QA test matrix for SEO][r822] · [D141 · Release notes](MASTER-BUILD-SPEC-2026-08.md#L6997) · [D147 · No fake depth](MASTER-BUILD-SPEC-2026-08.md#L7078) · [D148 · Explain consequences](MASTER-BUILD-SPEC-2026-08.md#L7092) · [D149 · Player agency](MASTER-BUILD-SPEC-2026-08.md#L7106) · [D150 · Fail for a reason](MASTER-BUILD-SPEC-2026-08.md#L7117) · [D151 · Difficulty rule][r643] · [D152 · Never punish refresh][r45] · [D153 · Server time][r542] · [D154 · Mobile first for games][r476] · [D155 · Accessibility first][r477] · [D156 · Test happy and weird paths](MASTER-BUILD-SPEC-2026-08.md#L7184) · [I · Game result screen standard](MASTER-BUILD-SPEC-2026-08.md#L7435) · [N · Do-not-ship list](MASTER-BUILD-SPEC-2026-08.md#L7563)

## Shared reports

### Evidence D01-2

D01.2 · X003.1

View a saved league opponent, venue, round and recorded date where available. Finished rounds show the score. An unfinished fixture keeps its score hidden. Check additional competitions, careers and modes.

### Evidence D01-3

D01.3 · D84.1 · X003.5 · X117.3

Soccer Career supports separate names for saves, independent copies and an empty destination before migration. Renaming preserves a backup. Aussie Rules Manager reads back a backup before replacing an unrecognized full season. Check the remaining games.

### Evidence X003-6

X003.6 · X003.7 · D01.5

Browser favorites survive a Soccer Career rename, signing and reload. Last played tracks verified changes during play. Saving a label or making a copy cannot invent a session. Compare the stage, team change, rating and recorded skill changes in career details. Check account saves and the other games separately.

### Evidence D84-2

D84.2 · D84.4

B297 matched 12,738 checkpoints and 40 unflagged histories. Only the two documented division labels changed in 200 extra academy reads. B296 matched all 12,738, plus 80 reads across 20 different unflagged 2004 histories. B295 matched 12,738 checkpoints across 16 seasons including 796 for 2005/06. B294 matched 11,942 checkpoints across 15 seasons including 795 for 2006/07. B293 matched 11,147 checkpoints across 14 seasons including 799 undated 2007/08 checkpoints. B291 matched all 10,348 checkpoints including 793 from undated 2008/09 careers. B290 matched all 9,555 checkpoints including 800 dated, league-only 2009/10 reads. B289 matched all 8,755 checkpoints including 797 undated 2009/10 reads. B288 matched 7,958 previous checkpoints including 796 reads of the dated 2010/11 schedule with no live cup. B287 matched 7,162 previous saves and views including 796 reads of the undated 2010/11 calendar. B285 matched 6,366 checkpoints including 797 dated 2011/12 saves without the cup. B284 matched 5,569 checkpoints including 798 undated 2011/12 saves. B282 matched 4,771 checkpoints including 796 dated 2012/13 saves without the cup. B281 matched 3,975 older checkpoints including 800 for 2012/13. B280 matched 3,175 older checkpoints, including all 20 dated 2013/14 clubs without the cup. B279 matched 2,383 older checkpoints, including all 20 undated 2013/14 teams. B278 matched the old 793 plus 795 dated checkpoints. B277 matched 793 undated checkpoints across all 20 clubs in 2014. B276 matched the same saves plus a B275 fair play result. B275 matched 2,371 saves in three prior French formats. A Nantes fair play finish persisted through settlement and reload. B274/273/272 matched 797/2,398/1,599 old checkpoints respectively. B273 covered three formats. B272. scripts/qa/soccerCareerFrenchSurvival.mjs --2016 checked 32 ties, 643 reads and 224 invalid records. B271. scripts/qa/soccerCareerFrenchCalendar.mjs --2016 checked 7,600 scheduled fixtures, 32 live games and 971 reads. All 800 old checkpoints and 20 completed seasons matched. B269. scripts/qa/soccerCareerCoupe2021.mjs --2017 checked 147 cup matches, 27 finals and 1,270 reads. Matched 1,595 checkpoints and 40 final records. B268. scripts/qa/soccerCareerFrenchCalendar.mjs --2017 checked 7,600 fixtures, 30 live games and 959 reads. Matched 798 old checkpoints and 20 final records. B267. scripts/qa/soccerCareerFrenchCalendar.mjs --2018 covered 7,600 fixtures. Legacy saves matched at 794 checkpoints and 20 final records. B266. scripts/qa/soccerCareerCoupe2021.mjs --2025 checked 166 ties in 80 careers. All 1,291 prior save checkpoints and 36 final records matched. B265. scripts/qa/soccerCareerFrenchCalendar.mjs --2025 checked 5,508 fixtures and 96 live games. All 1,293 older checks and 36 final records matched. B264. scripts/qa/soccerCareerCoupe2021.mjs --2024 checked 121 ties in 73 careers. All 646 dated and 644 undated save checkpoints and 36 final records matched. B263. scripts/qa/soccerCareerFrenchCalendar.mjs --2024 checked 306 fixtures per club and 914 reads. All 644 prior checkpoints and final records matched. B262. scripts/qa/soccerCareerCoupe2021.mjs --2023 played 116 ties in 65 careers, with 893 reads, 285 rejected changes and 18 severe injury starts. All 643 older checkpoints matched. B261. scripts/qa/soccerCareerFrenchCalendar.mjs --2023 checked 306 fixtures for each of 18 clubs, 88 live kickoffs and 940 reads. All 643 old checkpoints and final records matched. B260. scripts/qa/soccerCareerCoupe2021.mjs --2022 checked 75 careers, 986 reads, 255 rejected changes and 20 severe injury starts. The 796 previous league checkpoints matched. B259. scripts/qa/soccerCareerFrenchCalendar.mjs --2022 checked 20 clubs, 86 live games and 1,110 reads. All 796 earlier save checkpoints and 20 final records matched. B258. scripts/qa/soccerCareerFrenchSurvival.mjs --2021 checked 51 live ties, 1,026 reads and 357 rejected changes. Earlier 2021/22 league and cup careers kept their records. B257. scripts/qa/soccerCareerCoupe2021.mjs checked 75 careers, 114 cup ties and 15 finals, with 225 invalid save edits rejected. B256. scripts/qa/soccerCareerFrenchCalendar.mjs --2021 played 20 dated careers, 36 live games and 944 reads with all eight delays. B255. scripts/qa/soccerCareerFrenchSurvival.mjs played 28 ties, checked 621 reads and rejected 168 broken records. Older French and German comparisons matched. B254. scripts/qa/soccerCareerCoupe2020.mjs ran 73 seasons and rejected 135 broken records. Older league and cup saves matched through later summers. B253. scripts/qa/soccerCareerFrenchCalendar.mjs completed all 20 Ligue 1 seasons, 39 live games and 988 save reads. Earlier saves matched on 1,023 checkpoints. B252. scripts/qa/soccerCareerFrenchAcademy.mjs --debuts --access covered 12 opening campaigns plus a second year and 434 save reads. Original cup and career comparisons matched. B251. scripts/qa/soccerCareerFrenchAcademy.mjs ran 828 debuts through 4,554 reads. The 54-summer comparison matched twice and all 28 earlier French careers matched. B250. scripts/qa/soccerCareerCoupe.mjs ran 64 French seasons, 733 reads and 120 rejected changes. Compared 28 older French careers plus 701 Italian cases. B247. scripts/qa/soccerCareerCoppaSingle.mjs --extended --modern exercised 1,458 seasons, 2,236 games and 18,373 reloads. Earlier saves and replays matched across 641 cases and 60 old draws. B245. scripts/qa/soccerCareerCoppaSingle.mjs --extended covered 898 seasons, 1,362 matches and 11,240 reloads. In 361 older cases the save and replay comparisons matched. B243. scripts/qa/soccerCareerCoppaSingle.mjs checks 98 seasons, 182 matches, 1,403 reloads and seven damaged records. Previous outputs for 21 original seasons and two sets of 60 cup careers matched exactly. B242. scripts/qa/soccerCareerCoppaLive.mjs covers 240 careers, 632 matches, 4,119 reloads and 43 damaged cup records. The 21 untagged saves and 60 previous Italian draw saves and replays matched. B241. All 60 club starts retained player totals and the league record. In 21 old careers and two creation probes the previous and current versions wrote identical save bytes. B240. The previous and updated local FC Andorra screens wrote the same 4,862 bytes. The creation check covers both the current writer and untagged round trip. No save code changed. Soccer Career supports export, recovery and verified backup before repair. A missing appeal ruling can be reconstructed from its saved draw. Without proof, keep prior suspensions and outstanding decisions. Check other games and original affected devices.

### Evidence D84-3

D84.3 · X117.1 · X117.5 · X003.4

Preview a Soccer Career archive, file, active career or checkpoint before writing. The preview identifies the format, next decision and score restrictions. A successful format check cannot guarantee every historical item is available.

### Evidence D84-5

D84.5 · D84.6 · X003.3 · X117.2 · X117.4

Soccer Career compares browser and account names, stage, season and recorded save times. Selecting a version checks the account revision and the local bytes. Test live account sync, additional devices and other games.

### Evidence D12-1

D12.1 · D12.2

Soccer Career exposes each skill, the keeper weights and the last recorded development checkpoints. New rolls matched the season formula in 600 academy years. On older saves a morale-only event keeps the stored rating. Outfield positions still share a six-skill average. Distinct role fit and full cross-sport coverage remain open.

### Evidence X017-4

X017.4 · D14.4

Club Manager staff can revise the development outlook for young first-team players after a sustained run of form or a long injury. Scout notes keep the reason for one season. Full injury histories, other roles and sports remain open. Batch 192 separates injuries, overlapping bans and returns before kickoff. Of 120 older starts, 18 reached six concurrent injuries through league match 24. None reached six in the candidate sample. The original records survived upgrading a separate Crystal Palace save. See scripts/qa/clubManagerInjuryComparison.mjs, src/test/clubManagerTreatmentPanel.test.tsx and docs/SOCCER-ACCEPTANCE.md. Batch 111 checks early Premier League injury clusters across 120 starts with scripts/qa/clubManagerOpeningInjuries.mjs. Existing diagnosis lengths stayed fixed. Recheck the original six-player case on a published build. Batch 119 traced one inconsistent Tottenham injury to the identity of a generated keeper changing his rating progression. Both runs now agree on all 389 injuries in 1,392 matches and the same four recoveries of at least 125 days. No test squad had more than four unavailable. The original six-player save was unavailable. See docs/SOCCER-ACCEPTANCE.md. Batch 122 checked 360 starts. Through ten league games 49 squads had six different players hurt or more, but the highest concurrent number was five and the highest missing the next match was four. Injury records and previews matched across 1,080 reloads. See scripts/qa/clubManagerOpeningInjuries.mjs and src/test/clubManagerReportsDecember25.test.tsx.

### Evidence D17-2

D17.2 · X020.3

After the season reward, NBA and NFL let players retry all four drills. Soccer Career allows free runs of the four classic drills too. Tests covered another 80-point score, no extra reward, saved career integrity and random draws. MLB and NHL still close the drills. Verify weekly limits and the remaining position-specific drills.

### Evidence D21-5

D21.5 · X033.7

B365. When you played for your country this season and missed the final World Cup squad, the game now offers a response. In 500 careers it appeared 21 times, always after an omission. A missed qualifying group, a squad omission, an unused player and an unavailable player now have separate explanations. A full season away still records international finals without adding a cap or a trophy. Verify calendar overlaps and histories for all national competitions and eras.

### Evidence X033-1

X033.1 · X033.2

B364. Choose between two named associations before a first senior cap. The offer explains the commitment, selection and the effects of a public or private answer. No free caps, unretirement or rewritten stats. scripts/qa/soccerCareerAssociation.mjs checks 60 decisions and 120 save reads over five eras. Eligibility is conservative where prior citizenship and appearance types are unknown. Check the wider nationality rules and the public build.

### Evidence D22-1

D22.1 · X034.7

Soccer Career shows the rival tally and ties on international result cards. New tournament history records ties, winning margins and the recorded awards. No missing scores are inferred. For Club Manager, scripts/qa/soccerLisbonCampaigns.mjs checks three 2019-20 scoring awards through reload and summer, including a tie on nine goals. See docs/audits/european-visitors-2019.md for the 21 visiting clubs and limits. Other scoring races remain open. Completed votes can be compared with all finalists and tested against a projected goal or assist increase. A live in-season race still needs separate verification. Batch 111 ties the rival European medal and card to the settled season, club and eligible competition. The River Plate replay dismissed an old card without a penalty. See src/test/soccerReportsDecember25.test.ts.

### Evidence D22-2

D22.2 · X034.1

The live ceremony and saved votes compare each finalist by points for performance, titles and any Standard adjustment. A six-club simulation tests 720 votes before and after dismissal. A separate tournament check covers concurrent international titles and other clubs winning extra cups. Review balance across club levels and ability ranges. In 6,718 comparisons, the minimum extra goals and assists suggested by the review beat the chosen finalist. One fewer failed every time an increase was necessary.

### Evidence X034-4

X034.4 · X034.5

Run with --eras for nine ballot years. Check keeper scores, performance, teammates and points in the ceremony and archive. Of 1,560 ballots, 434 included keepers and 762 included another finalist from the player’s club. Shares describe awarded points on the shortlist. The game has no individual jurors or transfers of votes between teammates. Check how the system handles careers with a midseason club change.

### Evidence D40-1

D40.1 · D40.6

B421. Inter’s defender sees a third-minute booking and can still make an eleventh-minute choice before the second yellow is shown. The league ban does not block the next Coppa Italia game. See scripts/qa/soccerCareerItalianDisciplineBrowser.mjs. B420. A decision in the same minute as a red comes first. Following the clock or skipping to the next decision reveals the ban and its service at the right time. Tested at minute 1 and 17, including reloads. See scripts/qa/soccerCareerSpanishDiscipline.mjs. Soccer Career league playback can start paused. Step to the next event minute, stopping before an unresolved decision. The same minute can contain several events. Play 90 minutes also waits for a half-time restart and saves each decision before play continues. The German cup in new historical careers stops for an eligible chance in regulation and a second one in extra time. Only the part of the score and log up to that decision is shown. The saved prompt can be resumed on mobile and desktop. See scripts/qa/soccerCareerPokalBrowser.mjs. Full clock control, other competitions and other sports remain open. In the 2024 and 2025 delayed German ties, the next-decision control stops for the league opener and then the first cup match. Playing all 90 league minutes reaches the same date. See src/test/soccerCareerPokalCalendar.test.tsx. The 2022 and 2023 German seasons stop for four or five league games. A Leipzig keeper can face a shot in game four before the cup starts. The next-decision and full-match paths retain the league ledger through the cup result. In 2024 and 2025, winning the cup tie shows the next opponent and league round. Losing removes the countdown. Both routes survive reloading. B324. New Soccer Career simulations of the 2025 Club World Cup save both sides of shootouts, including sudden death. On Chromium and WebKit, advance, back, skip, restart and reload worked for the six, eight, twelve and fourteen kick sequences. A winner-only save still had three moments. See scripts/qa/soccerClubWorldShootouts.mjs. Earlier events and live decisions remain open. B325. New 2025 Club World Cup matches now replay regulation and extra time in Soccer Career. Step through shots, blocks, saves, goals and player contributions. Both engines reopened the match at kickoff without changing the save. Old formats still stop at the detail they recorded. See scripts/qa/soccerClubWorldShootouts.mjs. These are replays. Live choices are open.

### Evidence D42-1

D42.1 · D42.2

B421. The new Italian seasons retain the prior eleven career histories as controls. Added save checks at rule changes, on relegation and on return from a foreign league after a suspension. See scripts/qa/soccerCareerItalianDiscipline.mjs and scripts/qa/soccerCareerInternationalBans.mjs. B420. Five Spanish academy careers replayed two seasons each. Decisions, single matchdays and jumps preserved the cards, minutes, bans, scores and next fixture through 2,155 save reads including 103 unchanged old saves. See scripts/qa/soccerCareerSpanishDiscipline.mjs. B419. Soccer Career can review qualifying kicks one by one, rewind or go straight to the result. The tally and winner are checked against the recorded path without changing the season. See scripts/qa/soccerCareerFrenchReplays.mjs. Referee Career reconstructs an ordered match notebook from saved decisions. Compare selected and expected calls, goals, converted and missed penalties and the impact of a red card. Soccer Career also reconstructs the two opening shootouts from saved match data. Batch 148 replays two Club Manager penalty decisions in src/test/clubManagerVarScreen.test.tsx against recorded action and score changes. Both kicks reach the correct net after the decision. The European second-leg tests in src/test/liveSimMotion.test.tsx check the running aggregate and extra time on both calendars. Other sports and full match simulations need their own reviews. Historical Bundesliga careers now keep DFB-Pokal shots and shootouts from 2005-06 through 2025-26. The 42-career audit recovered 197 matches after loading their saves, with separate scores after 90 minutes, extra time and penalties. Batch 65 paired these careers with new individual DFB-Pokal records. All team scores held through settlement. The 320 px replay showed the substitute arriving at 59 minutes and scoring at 76. See docs/DFB-POKAL.md and src/test/soccerCareerPokalPlayer.test.tsx. New historical starts retain a choice on the corresponding shot in the archived German cup. The 2016 final in scripts/qa/soccerCareerPokalDecisions.mjs checked two winners from the same minute and the same 62 earlier matches. In scripts/qa/soccerCareerPokalExtraTime.mjs, 12 paths retain the second choice through the next full season. The 2007 derby keeps the 113th-minute goal after either choice at 105. Publication and the other cups are open. In scripts/qa/soccerCareerPokalCalendar.mjs, the four delayed ties open after league game one and the season calendar uses the same order. Two 2023 starts replay the saved draws and player records from 2026. The 2022 and 2023 German calendar checks include 25 seasons across all four dated editions. Cup timing, player roles, reloads, overlapping matches and 150 damaged records are checked in scripts/qa/soccerCareerPokalCalendar.mjs. The nine seasons in scripts/qa/soccerCareerPokalLeaguePhase.mjs checked 47 ties and 109 European matches including playoff exits, direct entries, two finals after league game 34 and 36 altered histories. Batch 104 replayed the suggested team plan and final score in 19 German group editions, including four games where the player did not appear. Goal times and live decisions remain open. Batch 105 compared the saved suggestion, player appearance, goals and points after each of 192 planned league phase games. WebKit and Chromium replayed eight saved games across four scenarios. Live knockout choices remain open. Batch 106 checked 90 leg replays through the semi-finals. The saved first score, return plan, aggregate, extra time and penalties stayed distinct. The plan is pregame. Live knockout play remains open. Batch 107 checked 320 moments in nine live Champions League finals. Both mobile engines reopened the stored shootout, final score and review. All 99 damaged records refused replay. Batch 108 covered 556 replay moments in 18 earlier finals, plus saved Lisbon restarts and the August final in both mobile browser engines. Batch 116 tested both semifinal legs from the player's perspective, extra time and every penalty in a saved shootout. See src/test/soccerCareerCopaField.test.ts. B344, D42.1 only. Spanish semifinals replay both shot logs separately. The 44th-minute stoppage and restart precede half-time in Valencia. The 56th-minute stoppage follows it in the derby. scripts/qa/soccerCareerCopaSuspension.mjs checks the archived order after resuming the saved match. B347, D42.2 only. The pre-match estimate in new La Liga seasons from 2020 follows home and away scoring rates before decisions. scripts/qa/soccerCareerLaLigaShots.mjs --calibrated compares each kickoff with no intervention, including 336 wins in 2,040 underdog games with scripted choices. The forecast survives both reports. The effect of preparation has not been isolated. B348, D42.2 only. scripts/qa/soccerCareerBundesligaShots.mjs --calibrated compares each match with a no-intervention control. In 1,740 underdog games the controls won 260 and scripted choices won 318. scripts/qa/liveLeagueBrowser.mjs --german-stats checks the forecast while a DFB-Pokal fixture is queued, including saves and both reports. Preparation effects remain open. B349, D42.2 only. scripts/qa/soccerCareerLigue1Shots.mjs --calibrated compared 8,232 live starts and 16,002 calls with matched controls. Underdogs won 359 of 1,918 with scripted choices and 284 in the controls. scripts/qa/liveLeagueBrowser.mjs --french-stats checks a PSG away game, forecast, failed write, replay and both reports in two browsers. Preparation effects remain open. B350, D42.2 only. scripts/qa/soccerCareerSerieAShots.mjs --calibrated paired 9,120 player games with no-intervention controls. The underdogs won 336 of 2,112 games with scripted choices and 273 when they let play continue. scripts/qa/liveLeagueBrowser.mjs --italian-stats checks the original forecast in both reports after reloading a 2-2 match and all three 2023 table rulings. Preparation and the English forecast remain open. B351, D42.2 only. scripts/qa/soccerCareerEnglishForecast.mjs compared 22,368 fixtures with their pre-match forecasts across 528 club seasons. Saved data and preparation alternatives matched both earlier runs exactly. src/test/soccerCareerEnglishForecast.test.tsx checks 84 archived fixtures, including a three-match preparation chapter. Full preparation balance and the other game modes are still open. B352. On the local build, a 45th-minute red and a 90th-minute yellow survived match calls, full time and the archive in Chromium and WebKit. Checked 912,000 simulated fixtures against the timing sample in scripts/qa/soccerCareerFrenchCardTimes.py. Earlier years use the same timing distribution.

### Evidence X029-1

X029.1 · X029.2 · X029.3 · X029.4

B235. Academy signing fees follow the club separately from trips and the U21 programme. A free signing keeps £68.36m intact. Old saves without costs get no invented bill. See src/test/clubManagerAcademyVisits.test.ts. B234. A £3m Japan trip stayed on the Arsenal books through three appointments. The new year cleared the bill. See scripts/qa/clubManagerAcademyReturn.mjs --spending. B232. The club keeps the scouting assignment and prior monthly reports when the manager returns in the same season. See src/test/clubManagerAcademyVisits.test.ts. B231. Choose a country, position and number of reports. The five start years each ran 32 scouting rounds in Japan. The 2005 trip found no right winger. The four others returned only RWs. Check long assignments and regional balance.

### Evidence X029-5

X029.5 · X029.7 · X029.8

B234. The ten year ends in scripts/qa/clubManagerAcademyReturn.mjs --decade cover 622 calendar dates and 45 midseason reloads. Unfinished trials end at 21. Minutes and completed assessments survive. See src/test/clubManagerAcademyVisits.test.ts. B233. A protected 18-year-old turned 19 while the manager was away. Eight of eight prospects returned that summer and in a later appointment. Seven remained after two summers. See scripts/qa/clubManagerAcademyReturn.mjs --summer. B232. A protected player stayed on Arsenal’s books during a change of job and return. See B233 for summer returns. B231. An enrolled prospect trains with the first team for two sessions. One protected place survives intake. The next cut is visible before the academy fills. Check overage exits, external trials and long saves.

### Evidence D23-1

D23.1 · D23.2 · D23.3 · X011.5 · X011.6

B282. The X025.2 check in scripts/qa/clubManagerTacticsBrowser.mjs --founding moved the right wing two points left while preserving the other ten spots and all IDs on reload. See src/test/TacticsScreen.freePositions.test.tsx for drag, keyboard, rejection, reset and cancellation. Club Manager starters can swap by dragging or using the position picker. The XI preview matched the saved change. A delayed click after a swap or a cancellation cannot open the picker. A fresh pointer press or Enter can. Bench dragging, other sports and accessibility still need work.

### Evidence X025-3

X025.3 · X025.4

B283. Checked possession and defensive shape presets, fixed keeper, ten unique outfield roles, live substitutions and reshapes, cost of recovery, passing choices, save continuity and goal attribution in Quick Sim and live play. See also src/test/clubManagerPhaseShapesUi.test.tsx for the two controls, the recovery view and the move behind a chance. Extreme shapes with all ten players high, longer balance checks and published checks remain open.

### Evidence X025-6

X025.6 · X025.8

B283. In the current tactics session the manager can recover the last eligible full XI after multiple edits. Left two spots open, undid one edit, restored all 11 original IDs and reloaded in ten browser runs. src/test/clubLineupUndo.test.tsx checks unavailable players, registration, save switching and write failures. B282. With --founding, 15 signings filled a legal XI in five eras, checked in Chromium and WebKit. Selected the LW for the RW slot, checked the two exchanged IDs, restored the exact XI, repeated, moved the RW and reloaded. The original screen still displayed ratings when editing. Checked all 11 numbered labels and their roles on the pitch, then the return to ratings with the save unchanged. Ordinary Undo goes back one edit. Changing formation or advancing the game does not offer a previous lineup. An incomplete previous lineup can still be restored by Undo. Long-term recovery and published checks remain open.

### Evidence X027-1

X027.1 · X027.2

B288. Assigned left and right takers independently, reloaded and checked both flags. After Kevin Schade came off, Dango Ouattara took the next right corner and Igor Thiago kept the left. The saved standing assignments were unchanged. Ranked backups, mobile checks and published evidence remain open.

### Evidence D38-1

D38.1 · D38.5 · D38.6 · X031.3 · X031.4 · X031.5 · X031.7

Manage a separate Champions League list. Optional recorded limits start with 17 places, reserve eight local places and count at most four from other clubs alone. Check two main keepers, three total, youth eligibility at kickoff, three knockout additions, transfers, emergency cover, reload and Quick Sim. The 2026/27 reference deadlines differ from the in-game kickoff lock. Validate other competitions and the real exceptions.

### Evidence X031-1

X031.1 · X031.6

Club Manager counts full domestic seasons with a checked club and association. The Celtic graduate earned one Celtic and two Aberdeen years. Expiry, re-signing, loan, recall, sale, purchase and reload kept separate histories. Check youth cutoffs, age 16 and a single local loan against known dates. Missing birthdays use game ages. Still open for other competition calendars, prior spells and 36-month records.

### Evidence D43-1

D43.1 · D43.4 · D43.6

B423. Triestina played the promoted reserve twice and Lazio in the main cup. The browser checks cover 48 live and quick matches, with 24 halftime reloads. See scripts/qa/clubManagerReserve2019.mjs and docs/SOCCER-ACCEPTANCE.md. New 2018 reviews show 38 or 36 games per club, the survival decider, both national final paths and the next places in Serie B. See src/test/clubManagerLegaPro2018Review.test.tsx. B422. The Serie C review shows 19 clubs per group and 36 league fixtures per team. The score selector reverses the away score for the selected club. It also shows each survival gap. See src/test/clubManagerLegaPro2017Review.test.tsx. B419. The 2016/17 group tables show all 38 fixtures per team, automatic places, the 28-club playoff, each survival gap and both legs where played. See src/components/club-manager/LegaPro2016Review.tsx. B418. The 2015/16 table explains who survives automatically in 13th, who plays off in 14th through 17th, and who goes down in 18th. The two matches in each tie are visible in src/components/club-manager/LegaProReview.tsx. Sort a played Soccer Career table without changing official ranks. Review the points gap to the nearest club across the relegation line and the other completed results from the same round. Simultaneous live scores and other game modes remain open. The historical DFB-Pokal view can show all 63 saved results, even after the player's club goes out. Every round is compared with the advancing clubs and saved winner before display. In German player careers the 2024-25 and 2025-26 European draw keeps revealing results after a player exit. The archived final records a winner. Simulated rival tiebreaks without recorded kicks show only who went through. B315. scripts/qa/clubManagerFoundingCup.mjs --founder-minutes via clubManagerCareerContinuity.mjs followed six custom starts through 484 matches. The two current clubs went down in 20th. In all four historical starts a created club finishing last remained in the top division. This gap stays open. B317. Club Manager, 19.6. In the four historical Premier League starts built from an empty squad, 20th place now leads to 46 Championship fixtures. scripts/qa/clubManagerCareerContinuity.mjs --founder-england checks the points gap to 17th, the review, all 44 clubs, budgets, player IDs and slot restoration. The control retained the old single-division rule. B318. Linked historical Premier League run-ins now show the gap to safety and the live fixtures that matter. Checked 236,196 historical outcomes plus the original 177,147. The West Brom 2015 save finished 17th on goal difference after reload on both browsers. All four created clubs returned via promotion over 12 seasons with dismissals off. Normal board outcomes are recorded separately in SOCCER-ACCEPTANCE.md.

### Evidence D43-2

D43.2 · X032.2 · X032.7

B423. The 2018 archive counts 1,083 results from 1,102 fixtures, applies 118 points of deductions including the excluded clubs and rebuilds the amended survival draw. See src/test/clubManagerLegaPro2018Archive.test.ts. B422. The 990 archived scores reproduce 56 final records and 68 penalty points. Reggiana took the last national seed ahead of Juve Stabia using 53 times 36/34 against 55. League rank breaks a level aggregate before points. See src/test/clubManagerLegaPro2017Archive.test.ts. B419. Reconstructed the 2016/17 Lega Pro draw, all 1,140 league and 51 postseason scores, 26 penalty points and the four promotions in src/test/clubManagerLegaPro2016Archive.test.ts. Replayed the separate 73-game cup, including seven shootouts, under its own away-goal rule. B418. Separate league and post-playoff standings follow circulars 170/DIV and 191/DIV. All 54 places in 2015/16, including 16 deductions, and all 22 playoff results match the historical checks in src/test/clubManagerLegaPro2015Archive.test.ts. Simulated ties use the higher league place for survival and extra time then kicks for promotion. B417. In 2014/15 extra time and penalties can decide promotion. Survival uses the higher league finish after a level aggregate. The archived games include five extra periods and three shootouts. See src/test/clubManagerLegaProReview.test.tsx. B402. The Serie B review explains seed and aggregate decisions. The 2018 Cittadella draw and 2022 Monza extra time match the recorded venues and scores. scripts/qa/soccerCareerFrenchAcademy.mjs checked 54 summers each. B297 --cup-2003 covered 101 summers and 2,056 reads including three seasons outside Ligue 1. B296 --cup-2004 covered 77 summers with 1,573 reads, including three years outside Ligue 1. B295 --cup-2005 covered 54 summers with 1,092 reads and three years outside Ligue 1. B294 --cup-2006 covered 54 summers with 1,014 reads and three years out of Ligue 1. B293 --cup-2007 covered 54 summers with 1,028 reads. B291 --cup-2008 covered 54 summers, 51 in the top flight, with 986 reads. B290 --cup-2009 needed 988 reads and --2009 stayed at 1,014. B289 --2009 needed 1,014 reads and --cup-2010 still needed 952. B288 --cup-2010 needed 952 reads and --2010 still needed 946. B287 --2010 needed 946 reads and --cup-2011 still needed 999. B285 --cup-2011 needed 999 reads. B284 --2011 needed 987 reads. B282 --cup-2012 needed 989 reads. B281 --2012 needed 983 reads. B280 --cup-2013 needed 973 reads. B279 --2013 had 961 reads. Eight schedule changes reopened on both engines. B278 --cup-2014 and --2014, B277 --2014, B276 --cup-2015 and --2015, B274 --2015, B273 --cup-2016 (949 reads), B272 --playoff-2016 and --2016, B271 --2016 (940 reads). Both browsers reopened the six rearranged dates. B269. scripts/qa/soccerCareerFrenchAcademy.mjs --cup-2017 covered 54 summers and 918 reads. Ten browser starts reopened. B268. scripts/qa/soccerCareerFrenchAcademy.mjs --2017 covered 54 summers and 897 reads. Ten starts reopened after the rearranged fixtures. B267. scripts/qa/soccerCareerFrenchAcademy.mjs --cup-2018 crossed 54 summers and 919 reads including the shortened season. B266. scripts/qa/soccerCareerFrenchAcademy.mjs --cup-2025 crossed 54 summers and 888 reads. scripts/qa/french2018.py checked 380 results against 20 club records. B265. scripts/qa/soccerCareerFrenchAcademy.mjs --nice crossed 54 summers and 877 reads. Both Paris clubs played separate fixtures. B264. scripts/qa/soccerCareerFrenchAcademy.mjs --cup-2024 crossed 54 summers and 878 reads. scripts/qa/french2025.py checked 306 games against all 18 club records. B263. scripts/qa/soccerCareerFrenchAcademy.mjs --reims crossed 54 summers and 875 reads. scripts/qa/frenchPlayoff2024.py checked all four matches. Cup play between survival legs remains open. B262. scripts/qa/soccerCareerFrenchAcademy.mjs --lille crossed 54 summers and 875 reads. scripts/qa/french2024.py and scripts/qa/coupe2021.py --2024 checked the following season and Reims dates. Dated 2024/25 play remains open. B261. scripts/qa/soccerCareerFrenchAcademy.mjs --smaller checked 54 summers and 860 reads. The 2023/24 league dates are playable. scripts/qa/coupe2021.py --2023 checked 15 cup ties. Cup play remains open. B260. scripts/qa/soccerCareerFrenchAcademy.mjs --april crossed 54 summers and 855 reads. scripts/qa/french2023.py checked 306 dates and the LFP sanction on 25 October. Dated play for that season remains open. B259. scripts/qa/soccerCareerFrenchAcademy.mjs --reduction checked 54 summers, 38 games with four down and no playoff in 2022/23, then 34 with 18 clubs. Simulated relegation continuity remains open. B258. scripts/qa/frenchPlayoff2021.py checked both LFP rulebooks and two shootouts at 120 minutes. scripts/qa/soccerCareerFrenchAcademy.mjs --barrage-2021 crossed 54 summers. B257. scripts/qa/soccerCareerFrenchAcademy.mjs --winter reopened 54 seasons with 848 reads. The previous 20 dated careers retained all 797 checkpoints. B256. scripts/qa/soccerCareerFrenchAcademy.mjs --rulings checked 54 seasons and 836 reads. The 2020 playoff remains in 2020/21. The 2021/22 cup and playoff remain open. B255. src/test/soccerCareerFrenchSurvival.test.ts replayed Nantes on away goals. The 2020/21 playoff is separate from the 38 league games. Historical fields still reset next summer. B254. scripts/qa/soccerCareerFrenchAcademy.mjs --spring covered 54 seasons and 834 reads. scripts/qa/frenchSurvivalHistory.py matched the relegation playoff entrants to eight Ligue 1 tables. B251. Four French paths covered 54 seasons. The same academy player followed Saint-Étienne through the changes of division and the 2026 handoff. B240. Two continuous Italian academy careers completed 44 senior campaigns with 618 save reads. Another 46 paths exercised 92 summers, including the 2006 Juventus absence, return, and all 20 handovers to 2026 at both ages. B239. New Italian historical careers use 20 clubs and 38 league games each, with title and survival playoffs on equal points from 2022/23. The full 420 club starts produced 26 separate tiebreaks. Next summer still follows recorded membership. The higher finisher hosts each second leg and advances on level aggregate after extra time. Earlier Spanish careers retain direct promotion. Check other competitions, historical tiebreaks and each era’s rules separately. In Soccer Career the table explains how the five countries break ties. Check the head-to-head order and Serie A deciders. Modern domestic cup replays track team attempts and separate regulation, extra time and shootouts. Player decisions during regulation remain open. New historical careers apply the 2011, 2013 and 2021 European tiebreak changes. See scripts/qa/soccerEuropeanGroupHistory.mjs for 152 published groups from 2005 through 2023 and 1,824 matches in both games. Coefficients remain open. See src/test/soccerEuropeanEraRules.test.ts for Benfica and PSG in 2022-23, a simulated summer and unmarked saves. In new historical manager careers the 2024-25 draw uses the completed domestic tables and the holder. See src/test/clubManagerEraLeaguePhase.test.ts for draw constraints. The 2022-23 and 2023-24 historical manager groups take earned places, the defending champion and the 13 visiting clubs from each edition in src/lib/clubManagerEuropeanVisitors.ts. The 40 accepted jobs in scripts/qa/clubManagerEraLeaguePhase.mjs retain 3,794 earlier scores across group and knockout moves. The League Path archive in scripts/qa/soccerEuropeanQualifyingHistory.mjs matches 25 two-leg ties from 2021 through 2023 and keeps 20 shootout kicks out of the score. New 2021-24 historical careers play the third round and playoffs for France’s third club and check both holders. See scripts/qa/soccerEuropeanAccess.mjs and src/test/soccerEuropeanQualifying.test.tsx. The 2019-20 Lisbon finish in scripts/qa/soccerLisbonCampaigns.mjs now has 23 knockout matches with no quarter-final or semi-final return legs in new games. Managed, watched and player saves reopen with the original format preserved for old games. The historical Premier League test in src/test/soccerCareerHistoricalPremier.test.tsx applies the 2019 change from a playoff to head-to-head points, then away goals, with a playoff if tied. The archive and simulation in src/test/soccerCareerHistoricalBundesliga.test.tsx separate direct relegation through 2007-08 from the playoff from 2008-09. All 18 recorded ties include three decided by away goals and one by penalties. German Champions League qualification from 2006-07 through 2017-18 keeps away goals through extra time. The German manager playoff changes in 2008-09 and 2021-22 with a saved career in scripts/qa/clubManagerGermanMarket.mjs. Earlier rounds, full access adjustments and final coefficient and discipline tiebreaks need more evidence. Bundesliga playoff decisions use away goals through 2020-21, including extra time. From 2021-22 a level aggregate gives extra time and then penalties. See src/test/soccerCareerGermanPlayoff.test.tsx. In the historical DFB-Pokal, a single tie can now reach extra time in any round. The 2005 test follows both teams from 2-2 at 90 minutes to 4-4 after extra time. See docs/DFB-POKAL.md for edition coverage and rule limitations. The German Supercup from 2010 through 2026 goes directly from 90 minutes to penalties. The previous season’s saved league and cup winners meet. A double brings in the league runner-up. The real date is shown separately from the simulated slot. See docs/GERMAN-SUPERCUP.md. In historical La Liga, a tie between clubs can split into a smaller group. Compare the remaining teams again. See docs/LA-LIGA.md for a 2010-11 case reconstructed from all six results. The Spanish tables in new historical Club Manager saves and Soccer Career now show the scores that settle each comparison. See src/test/clubManagerSpanishTable.test.tsx for all 67 recorded ties and scripts/qa/clubManagerSpanishTable.mjs for two changed season reviews and twelve unedited seasons. Both games reproduce the 2019-20 Ligue 1 final ranking from 279 results, including Nice over Reims on their two meetings and Strasbourg ahead of Angers on points per game. See scripts/qa/frenchSeasons.mjs and src/test/soccerCareerHistoricalLigue1.test.tsx. The historical 2022-23 French exchange now checks all 760 scores against both saved tables. See src/test/clubManagerFrenchMovement.test.ts and docs/FRENCH-SEASONS.md for the sporting and administrative outcomes. The four 2024 playoff scores now replay in src/test/clubManagerFrenchRace.test.ts. The audit also checks 612 scores in 2024-25, all 17 National records and the two Ligue 2 survival playoff legs. The simulated National field, order of tiebreaks and administrative exceptions still limit historical coverage. In the historical German cup, How a draw works explains the two full 15-minute halves, penalties and sudden death. The 2005 Leverkusen quarter-final either ends at 120 minutes or goes to penalties. See scripts/qa/soccerCareerPokalExtraTime.mjs. src/test/soccerGermanKnockout.test.tsx covers both sides of a shootout and rejects away goals, inflated aggregates and extra time without a level score in the two German league-phase seasons. The 2023-24 group route uses scripts/qa/soccerCareerGroups2023.mjs to compare both legs and stored results, including 136 altered campaigns rejected by the reader. No historical comparison changed. The 2022-23 group route adds 23 campaigns and 976 reloads, including every exit round and a win. The reader rejected 158 altered campaigns. In 2021-22 the route checks cover three shootouts, three extra-time decisions and three neutral finals. Unequal away goals on level aggregate do not decide the tie. The save reader rejected 175 altered campaigns in the 22-season run. The cancelled leg awards no match points. In 2020-21, count the visitor's goals at 90 minutes and again after extra time only if needed. The test checks 2,500 score, venue and rule combinations. Neutral finals never use away goals. In the 2019-20 draw, away goals apply in the last 16. Batch 95 checked one neutral match per tie from the quarter-finals in Lisbon and rejected added legs. Batch 96 tested away goals through the semi-finals in 2018-19. One phone save showed Porto advancing at 1-1. Two different simulated winners matched their own final on 1 June in Madrid. Batch 97 played both Hoffenheim and Liverpool legs by touch and resumed after each. Separate 1-0 and 3-2 aggregates led to elimination and qualification. The Kyiv final used a single game on 26 May 2018. Batch 98 passed 12 narrow phone scenarios across both Young Boys and Lazio legs, live groups and archived knockout draws. The finals used Milan in 2016 and Cardiff in 2017. Batch 99 passed 12 phone checks for Copenhagen and PAOK qualifying, live groups and archives. The finals used Lisbon in 2014 and Berlin in 2015. Batch 100. Seventeen knockout ties ended on away goals. The 2012 phone case also took Gladbach through against Kyiv after a 2-0 win and a 3-1 loss. Both legs and the aggregate were visible. Batch 101 covered Stuttgart and Werder Bremen in qualifying, Madrid and London finals, 18 away goals decisions and 14 phone cases across both seasons. Batch 102 checked the Bremen and Schalke qualifiers, the 2008 stadium conflict, delayed league games and the finals at Luzhniki and Stadio Olimpico. Batch 103 checked Basel, Osasuna, the March 2006 Milan stadium conflict, the German league clash and the two resulting final dates. The 2023 through 2026 draws now show their neutral grounds. Batch 106 checked home and away first legs, a level score and both sides of the required return margin. The phone screen explains that away goals no longer break a tie. Dortmund beat Slavia Prague 4-2 after extra time but went out 4-5 across the two legs. Batch 107 tested neutral finals at the Munich and Budapest venues. The original simulation remained identical on older saves. Extra time, shootouts, season totals and the saved bracket agreed in nine local runs. B298. Rebuilt 306 Division 1 results from 2000/01 with appeal rulings. Matched all 72 membership checks for 2000 to 2002. See scripts/qa/french2001.py and scripts/qa/soccerCareerFrenchIntake.mjs. B332. scripts/qa/clubManagerItaly2010.mjs compared the historical Italian promotion, relegation and playoff rules to 842 league results, eight playoff legs and all 42 places the following season. This is a rules replay. The second tier needs an independently confirmed player pool before career integration. B333. scripts/qa/clubManagerItalianDivision.mjs --careers replayed 128 simulated Serie B seasons and eight actual game saves. 494 players across 22 clubs passed the opening checks. The loan review separates 33 matching descriptions, 33 one-sided records, 13 term differences and two ownership conflicts. This is a proposed exchange only. The division remains disconnected. B334. scripts/qa/clubManagerItalianLoans.mjs checked 78 contracts at all 20 Serie A clubs, 40 save round trips and 1,560 borrower and parent comparisons. The offline selection rules cover 96 loan spells and exclude one stale listing. Five loans with shared rights and seven unresolved cases stay outside sole ownership. Live contracts and season changes remain open. B335. scripts/qa/clubManagerItalianIntake.mjs reconciled 91 players, 360 listings and 15 earlier identities. A regression now holds separate origins for two defenders named Luca Ceccarelli born four days apart. Seven 2011 cases still require review and the new squads are not active in player saves. B336. scripts/qa/clubManagerItalianSummer.mjs checks first-year loan eligibility separately from summer ownership. A premature import changed 309 results in the Brescia experiment. Deferring it preserved every result. Two simulated retirements stayed out. No historical references or live saves changed. B337. scripts/qa/clubManagerLoanSquadsComparison.mjs opened five previous careers on both engines, preserving all 242 observations, 152,615 draws and final saves. The new English selection check applies to new careers. Di Tacchio and the other 13 disputed entries stay under review. B338. In four English starts the player sits out only the Premier League game against his parent. Stevan Jovetić can still represent Udinese against Fiorentina. Five older saves retained the same 242 observations and final bytes. The historical Italian ownership checks remain open. B339. The five eras retained the correct employer, borrower and parent through the first summer in 20 cases. Five older saves still matched at 242 checkpoints. Italian second-division history remains isolated pending the remaining claims and roster work. B340. scripts/qa/clubManagerLoanJobs.mjs --settlements checked a dated absence at both jobs, medical clearance and summer expiry. A seeded 36th-minute keeper injury reproduced Skip being disabled. Both full browser runs covered the panel, halftime reload and every starter at full time. Five old saves still match the batch 336 comparison. Domestic loan limits and the Italian claims need further work.

### Evidence D43-3

D43.3 · X032.1 · X032.6

B423. The 2018/19 Serie C archive replays all 72 cup games, 37 promotion fixtures and eight survival legs. Two playoff winners join three group winners in Serie B. See docs/ITALY-SERIE-C-2018.md. B422. The Serie C cup sends one team to the national playoffs. Lega Pro 31/L confirms who rests after the opener and how away goals settle group and two-leg ties. See docs/ITALY-SERIE-C-2017.md. Replayed the 69 cup games, 38 promotion fixtures and six survival legs. The review explains the fourth-place fallback, eleventh place, the semifinal draw and which club hosts each return. See src/components/club-manager/LegaPro2016Review.tsx. B419. The review shows which clubs pass the first round, the cup berth and its fallback, the second-leg host and the score or ranking behind each decision. See src/test/clubManagerLegaPro2016Review.test.tsx. B418. The review reports the deciding figures from the league’s 159/DIV tiebreak rules, including away wins and home losses. The 2015/16 Lega Pro review shows the race between three groups of 18, all 34 scores for a club, survival legs and 15 teams qualifying for the next 60-club field. See src/test/clubManagerLegaPro2015Review.test.tsx. B417. The Lega Pro review shows all 60 teams, the three clubs chasing two places in fourth, all eight seeds and every knockout score. The original 2014/15 draw and 22 playoff matches are in src/test/clubManagerLegaProArchive.test.ts. B402. All 104 Italian playoff games gave the 13 recorded winners. Three created-club reviews kept both divisions after the summer and reload in two browser engines. In new Spanish Club Manager starts the top two in Segunda go up directly. Two semifinals and a final settle the third place. The draw, scores and aggregate survive reload. The review and next league use the actual winner. In Soccer Career, promotion gaps follow the Championship table. Play 46 matchdays, send third through eighth to the bracket and verify all three arrivals in the Premier League after reloading. Older careers retain their rules. Other playoff formats remain open. The eight additional Soccer Career divisions settle from actual played tables. They use the existing direct exchanges. The continental cup replay checks both legs against the aggregate. In 2021-24 European qualifying, scripts/qa/soccerEuropeanAccess.mjs checks the draw, saved scores and entry to the group stage in both career modes. See scripts/qa/clubManagerGermanMovement.mjs for two-leg German promotion, the live aggregate and next summer. In historical Soccer Career, 16th place in the Bundesliga reveals the real second-tier challenger and first ground before either leg. Both match scores, aggregate and the winner survive decisions and reloads. See scripts/qa/soccerCareerGermanPlayoff.mjs. In the 2025-26 Germany cases in scripts/qa/soccerCareerEurope2024.mjs, Heidenheim and St. Pauli each confirmed both legs against Paderborn after a Champions League season. Both aggregates and the additional player credits were checked after reopening the slot on a 320 pixel phone. The 2024-25 and 2025-26 Bundesliga player careers now show the European draw from the play-offs to the final, including other teams after elimination. scripts/qa/soccerCareerEuropeanDraw.mjs checks the 24 qualifiers, each leg and every winner against the saved route. In new 2023-24 Bundesliga player careers, scripts/qa/soccerCareerGroups2023.mjs traces 4,442 legal groups as winner and runner-up and follows the entire knockout draw after elimination. Both 320 pixel views read 32 clubs, goals and points. For 2022-23, the five German entrants and simulated replacements passed another 9,970 routes. Live and archived matchdays show both fixtures from every group with the standings for that date. The new 2021-22 German player draw adds 4,348 possible groups and 8,696 qualifying routes. Both groups and the last 16 respect association and Russia-Ukraine separation. A simulated Zenit qualifier keeps only the February leg. Its opponent goes through after the suspension, without a second score or extra appearance. Check other draws and scheduling rules. The 2020-21 draw covered 4,480 German groups and 8,960 winner or runner-up routes. A 320 pixel replay showed Bayern advancing at 2-2 on an away goal in extra time. Batch 95 checked 9,412 last-16 routes in 2019-20. Four returns took place in March and four waited until August. The player draw and archived opponents shared the same results. In the 2018-19 Bundesliga draw, batch 96 checked all 9,092 winner and runner-up routes, legal pots, home order, 660 live states and 189 rejected edits. Batch 97 passed 5,304 legal direct groups and 5,490 through qualifying in 2017-18, each with both seeding outcomes. The 16 seasons covered 328 live states and 60 rejected edits. Batch 98 checked 40,404 winner and runner-up outcomes across the 2015 and 2016 draws. The new 32 seasons included 674 live checks and 123 rejected edits. Batch 99 checked 45,500 winner and runner-up paths in the 2013 and 2014 full draws. Ninety seasons included 1,800 live checks and 294 rejected edits. Batch 100. The 2011 and 2012 full fields passed 47,354 routes and 129 seasons. The tests inspected 2,721 live draws and rejected 399 altered records. Playoff winners advanced and defeated clubs got no group fixtures. Batch 101 inspected 2,675 live draws over 132 German seasons in 2009-10 and 2010-11. Tests rejected 396 altered records and checked 48,990 group winner and runner-up routes. Batch 102 covered 60,920 winner and runner-up routes, 2,594 live checks, 451 rejected edits and 137 campaigns in 2007-08 and 2008-09. Batch 103 exercised 49,304 group routes, 135 seasons, 2,890 live checks and 429 refused edits in 2005-06 and 2006-07. Batch 106 checked the first-leg margin and both plans against the 2024 and 2025 German draws. A seeded club could see the feeder but could only make a choice after both play-off legs. The replay kept Monaco at 3-3 on aggregate with a separate 4-2 shootout.

### Evidence D47-1

D47.1 · D47.2

B407. Seven prospects signed 21 deals and kept their contracts over 63 reloads. All 45 invalid, duplicate or unaffordable offers were blocked. B255. scripts/qa/clubManagerOpeningCover.mjs checked 501 modern jobs and 1,002 reads. scripts/qa/clubManagerUclClock.mjs matched the opening goalkeeper and every score across two clocks while retaining both legacy outcomes. Club Manager search explains future, current and missed classes. Signing a 2022 Barcelona graduate requires a place and wages. A duplicate signing is blocked. Compare the broader academy, AI promotions, registration and other sports. Two copies of a 2005 German career now generate identical youth IDs, squads and tables through six seasons and six summers with a clock change between runs. The previous youth IDs depended on the other slot. See docs/GERMAN-SUPERCUP.md. Batch 108 traced the first divergent summer to three academy IDs. Current fresh careers keep the same IDs after another career recruits and after a clock change. Five WebKit slots replayed twice in the engine.

### Evidence D47-4

D47.4 · X032.5

B419. A 512-seed comparison kept the same 3,564,796 matches under reversed input order, including 37,376 Lega Pro Cup games. Seven new registrations compete for 15 spots in 2016, with earlier formats kept for old saves. See src/test/clubManagerLegaPro2016Career.test.ts. B418. The 2015/16 change to 34 games per club and the return to 38 kept all entrants across 512 three-season simulations. Club Manager covers the third tier in the background only. See src/test/clubManagerLegaPro2015.test.ts. B417. Three groups of 20 replace Prima Divisione in new 2010 careers. All 1,140 results and 60 records were replayed separately from the simulated league. Later years still repeat that format. See docs/SOCCER-ACCEPTANCE.md. B408. Replayed survival in 2011/12 and both Prima Divisione groups through 2013/14. Both browsers checked 1,636 league scores, 60 knockout games and 282 simulated qualifiers. The 2014 reform is still open. B406. Reconstructed 612 matches and 12 playoff legs for the 2011/12 Prima Divisione. Both browsers checked the two tables and individual results. Later formats remain open. B405. Survival playoffs account for the points gap and 2015/16 tiebreak change. Four winners join from a simulated 36-team field. Historical qualifying formats remain open. B404. The 2011/12 to 2025/26 return legs cover away goals, the June restart and extra time. Twelve browser restores checked the aggregate in both dugouts. B403. The 19-club calendar recorded nine other games in each rest round. The new career checked 22 live cup games, six extra periods and three shootouts. B400. Played 12 direct careers through summer, checking 822 dates, 996 reloads, 24 moves and both cup finals. B399. Checked 18 season reviews, both domestic cups, 120 previews, 18 job changes, three dismissals and 1,113 reloads. B398. Checked 800 job previews, 80 moves, 40 closed jobs and 253 reloads. Three clubs reached season two after both cup finals. B397. All 22 league timing careers reached season two. A Spanish club formed from 15 signings also completed its opening season. B396. A 2010 custom club completed 456 games over 12 seasons with 221 reloads, 69 further purchases and 65 renewals. Historical relegation remains open. B395. Five Spanish founders each signed 15 real players and played 12 seasons. The 2010 club had 70 purchases and 56 renewals after founding. Historical relegation remains open. B394. A 12-year custom club finished 456 league matches with 214 reloads, 70 purchases and 60 renewals. Historical relegation remains open. B393. The new 68-entry calendar kept 56 paid weeks. A custom club reached its thirteenth year after 456 matches, 217 reloads and 63 renewals. Historical relegation is open. B392. A separate £83m custom club finished 12 seasons with 456 matches, 218 reloads, 65 purchases and 63 renewals. Historical Serie A still lacks relegation. Six seasons kept 56 payroll charges each. Extra results did not spend fitness or window time. B391. Dated deadlines, injury recovery and 280 payroll charges across five Italian seasons. Background cup ties still settle together. See src/test/clubManagerItalianWindows.test.ts. B390. Inter’s two finals were four days apart in a simulated 2010/11 season. The ordinary finals stayed on 28 and 29 May in three others. See scripts/qa/clubManagerItalianDates.mjs. B297 tested 16,384 paths in 2003/04, 200 careers, 22 browser cases and 510 damaged saves. B296 tested all 16,384 paths in 2004/05, 150 careers, 20 browser cases and 765 damaged saves. B295 checked all 16,384 paths in 2005/06, 130 careers, 20 cup browser cases and 1,035 altered saves. B294 checked all 16,384 paths in 2006/07, including 1,024 with both semifinal moves. Covered 117 careers, 20 browser checks and 675 rejected save changes. B293 checked all 16,384 paths in 2007/08. Only 4,096 paths moved the first semifinal for Marseille. Covered 109 played careers, 22 browser checks and 690 rejected save edits. B291 checked all 16,384 paths in 2008/09, 97 played careers, both possible semifinal moves and the Lyon quarterfinal move. All 64 finals stayed on 9 May. B290. scripts/qa/soccerCareerCoupePaths.mjs checked 16,384 paths through the 2009/10 cup and did so again for 2010/11. Reconciled all 380 games and 15 ties of 2008/09. B289. scripts/qa/soccerCareerFrenchCalendar.mjs checked the 380 games, all 20 tables and 22 date changes in 2009/10. Two browser engines played through all 12 rescheduled dates. The cup source audit covers 15 ties. B288. scripts/qa/soccerCareerCoupePaths.mjs checked all 16,384 paths through the 2010/11 French Cup. Checked 91 careers, 32 finals, 16 browser cases and 22 league starts. scripts/qa/french2018.py --2009 checked 380 fixtures, 22 calendar changes and 31 completed match reports. The 2009/10 rulebook was unavailable. B287. scripts/qa/soccerCareerFrenchCalendar.mjs --2010 checked all 20 tables and both card settings. Both browsers played and reopened all 11 delayed league dates. Tested the unresolved Monaco and Valenciennes tie and 2,660,000 games across seven seasons. The 2010/11 French Cup source check reconciled 15 ties, two shootouts and both borrowed venues. B286. scripts/qa/french2018.py --2010 checked all 380 results, three conflicting dates and eleven late fixtures before adding dates to the game. B285. scripts/qa/soccerCareerCoupePaths.mjs checked all 245,760 ties in each of five editions. For 2011/12, 105 careers, 46 player finals and 12 browser checks. B284. scripts/qa/soccerCareerFrenchCalendar.mjs --2011 matched 20 full tables, eight delayed games, 36 live matches and 983 reads. scripts/qa/coupe2018.py --2011 checked all 15 cup ties and the federation venue change. B283. scripts/qa/french2018.py --2011 checked 380 matches with eight postponed dates, six conflicting archive entries and 20 final records. B282. scripts/qa/soccerCareerCoupePaths.mjs checked 983,040 ties across four seasons. For 2012/13, 105 careers, 40 player finals and 12 live browser checks. B281. scripts/qa/soccerCareerFrenchCalendar.mjs --2012 checked 20 table projections, four delayed games and the two effective points before kickoff. B280. scripts/qa/soccerCareerCoupePaths.mjs checked 245,760 more ties with two rest days. 99 careers, 39 player finals, 12 live browser cases. B279. scripts/qa/soccerCareerFrenchCalendar.mjs --2013 matched all 20 tables. Eight rescheduled fixtures, 36 live games, 965 reads. B278. scripts/qa/soccerCareerCoupePaths.mjs checked 491,520 ties over two seasons. 91 careers in 2014/15 and 12 browser checks of moved ties and finals. B277. scripts/qa/french2018.py --2014 reconciled two Lens dates. All 20 career tables, 30 live games, 12 browser starts and 54 summers passed. B276. scripts/qa/soccerCareerCoupe2021.mjs --2015 covered 81 starts, 142 games and 405 bad records. Only Monaco needed a later quarter-final. B275. scripts/qa/soccerCareerFrenchDiscipline.mjs compared 760,000 games with and without league cards. All 11 ties resolved. 64 live games, 24 starts and four browser reloads of a tie. B274. scripts/qa/soccerCareerFrenchCalendar.mjs --2015 passed 32 live games and 964 reads. Twelve browser starts. B273. scripts/qa/french2018.py --2015 matched 380 fixtures. scripts/qa/soccerCareerCoupe2021.mjs --2016 checked 139 ties in 104 careers and rejected 180 damaged records. B272. scripts/qa/coupe2018.py --2016 checked 15 ties and FFF rules. src/test/soccerCareerFrenchSurvival.test.ts covered Troyes and away goals in extra time. B271. scripts/qa/french2018.py --2016 checked 380 dates and every club record. src/test/soccerCareerFrenchAcademy.test.ts separates Lyon’s points from goals and tests the 2016 rule for ties. B269. src/test/soccerCareerCoupe.test.tsx covered all 64 neutral finals in 2017/18. scripts/qa/coupe2018.py --2017 checked all 15 ties. B268. src/test/soccerCareerHistoricalLigue1.test.tsx checked the order of rounds 31 and 30. scripts/qa/french2018.py --playoff checked the venues. No 2017/18 playable playoff yet. B267. scripts/qa/soccerCareerCoupe2021.mjs --2018 covered 148 ties. scripts/qa/soccerCareerFrenchSurvival.mjs --2018 settled 34 playoffs. B266. src/test/soccerCareerCoupe.test.tsx checked all 64 possible finals. Nice lost the 22 May final and played both survival legs in a three-season test. B265. src/test/soccerCareerHistoricalLigue1.test.tsx replayed 306 results. scripts/qa/soccerCareerFrenchSurvival.mjs --2025 checked 31 playoffs and 217 rejected changes. B264. src/test/soccerCareerHistoricalLigue1.test.tsx checked Metz away, PSG in Saint-Denis and Metz at home. src/test/soccerCareerCoupe.test.tsx checked all 64 potential final pairings. B263. src/test/soccerCareerHistoricalLigue1.test.tsx replayed the 2024/25 table for 18 clubs without changing the seven-goal save limit. The survival audit played 31 ties and rejected 217 changes. B262. src/test/soccerCareerCoupe.test.tsx checked all 64 finals. src/lib/soccerSeasonCalendar.test.ts preserves the 34-game clock. Montpellier played the final and both playoff legs in the same save. B261. src/test/soccerCareerHistoricalLigue1.test.tsx reconstructed the complete 2023/24 table including the Metz tiebreak. scripts/qa/soccerCareerFrenchSurvival.mjs --2023 covered 34 ties for 16th and 238 rejected changes. B260. src/test/soccerCareerCoupe.test.tsx checked 64 possible 2022/23 finals. League commitments move the cup to 26 April. The actual pairing retains 29 April. B259. src/test/soccerCareerHistoricalLigue1.test.tsx replayed the 380 results from five clubs on the dated 2022/23 schedule. scripts/qa/coupe2021.py --2022 reconciled 15 cup ties. Playable cup pending. B258. scripts/qa/french2022.py reconciled 380 dates with the 2022/23 score fixture. The Lorient vs Lyon match was played on 7 September. Live use remains open. B257. src/test/soccerCareerCoupe.test.tsx checked all 64 possible finals and the Versailles home reversals in the 2021/22 cup. B256. src/test/soccerCareerHistoricalLigue1.test.tsx replayed all 380 results and both points deductions from four clubs. Earlier schedules keep their draws. B255. scripts/qa/french2021.py confirmed 380 games, two abandoned games replayed, two official deductions and all 20 standings. scripts/qa/coupe2021.py matched 15 ties and the five shootouts at 90 minutes. Dated play for 2021/22 is still open. B254. scripts/qa/coupe2020.py matched all 15 ties. The saved calendar now follows the same league dates as the spring cup. B253. scripts/qa/french2020.py verified 380 fixtures, including ten delayed games. The separate results replay restored the 2020/21 table from four clubs. B252. scripts/qa/frenchAcademyEurope.py checks 21 UEFA lists. The 828 French starts agreed on 94 direct entries, 36 qualifiers and 698 clubs outside the competition. B251. Every Ligue 1 field from 2005 to 2025 is selectable by debut year. Old French saves retain their original offer pool. B250. scripts/qa/soccerCareerCoupe.mjs checked 15 single ties against the archive and used the 27 or 28 real league dates for the player. The Coupe de France opens at the last 16 for 2019/20 only. B247. New careers reach 2025/26 from the last 16 in Italy. scripts/qa/soccerCareerCoppaPaths.mjs --modern checked 3,500 draws and 59,500 games with 176 calendar changes in generated brackets. B245. New careers include the 2009/10 to 2018/19 Italian cup draws from the last 16. scripts/qa/soccerCareerCoppaPaths.mjs --extended checked 85,000 fixtures across 5,000 brackets, with 438 moved for clashes. B243. The 2008/09 format is playable in new careers. scripts/qa/soccerCareerCoppaSources.mjs checks 289 dates in 17 later seasons offline and flags six potential clashes for alternative participants. B242. scripts/qa/soccerCareerCoppa2008.mjs checks all 17 dates from the 2008/09 last 16 through the final against Serie A. Interactive fixtures cover the prior three seasons. B241. scripts/qa/soccerCareerCoppaArchive.py matched all 89 games from the real last 16 through the finals for 2005/06 through 2007/08. Across 1,500 alternate draws, 1,089 games moved to avoid league clashes. B239. Soccer Career uses 7,980 Serie A fixtures in 21 seasons. The new fixture clock retains the source round, including suspensions and the August 2020 finish. Both the Spanish and Italian schedules passed all 420 club starts each. Review the scheduler’s first rejected European date and reason on a current Premier League calendar. Confirmed 3 to 9 December for four clubs with all league and domestic cup dates retained. Calendar training controls preserve individual orders. Light recovery uses the same decision as Training. Check the wider schedule, European routes, transfers between jobs and public release. The 2020 final reserves 30 September in both German divisions. A manager with a confirmed group opponent can jump to 7 October from the date change. See src/test/clubManagerGermanSupercup.test.tsx. For Soccer Career, scripts/qa/germanCupOpeningDates.py cross-checks 64 opening dates in 2024 and 2025. In new played Bundesliga careers the four delayed ties follow matchday one. Two simulated Supercup clashes moved other ties to the same midweek window. The match screen and archive mark the changes. See scripts/qa/soccerCareerPokalCalendar.mjs. The opening draw now covers local dates in 2022 through 2025. Existing saves from 2022 and 2023 use the first week of each round or leg in scripts/qa/germanCupSeasonWindows.py. In fresh historical careers the later cup dates depend on the actual draw and the number of games that club has played. Later draws are simulated. In fresh historical careers the 2024 and 2025 schedules now cover round two to the final plus eight European games, both playoff legs and the remaining knockout dates. See docs/SOCCER-ACCEPTANCE.md. The first pro season uses the actual German entrants in 2022 to 2025. See scripts/qa/germanOpeningFields.py for 66 direct places and 13 qualifying ties across 21 seasons. The 13 qualifying ties now show the August dates and home order from the historical draw. New Bundesliga matchday saves for 2005 to 2017 use those dates alongside the cup opener and 3,978 archived league fixtures. Earlier saves retain their schedule. See scripts/qa/soccerCareerBundesliga.mjs for 234 team calendars, postponements, alternate qualifiers, 20 seasons and reloads. New careers from 2005-06 to 2017-18 use the six group dates and knockout windows for their season. The 2005 winter cup ties can both follow game 17. The 2007 finals both follow game 34. In April 2008 Berlin comes before the European semi-final, both after game 29. Replays order both finals by date in 2009 and 2010. The two delayed January 2011 games require the same draw. See scripts/qa/soccerCareerGermanSeason.mjs for 227 completed seasons, including every possible stage of elimination for Dortmund in 2012-13, and docs/SOCCER-ACCEPTANCE.md for the source checks. In 69 more cases covering 2015-16 to 2017-18, European scores and points appear as league games pass. The final still waits for the season report. For 2005-06 to 2014-15, 202 more seasons matched 1,732 results against the final record. The four-club table, points and other scores are checked after each group matchday in scripts/qa/soccerCareerGermanGroups.mjs. For 2018-22, the dated Bundesliga uses eight postponed fixtures and three late cup openers. The remaining 124 domestic ties now set the round windows for new starts. In 83 season runs, 15 draws moved one conflicting league fixture after qualification and 29 eligible draws kept the archived dates. See docs/SOCCER-ACCEPTANCE.md, batches 83 and 84. scripts/qa/buildGermanEurope2018.py checks all 36 Bundesliga slots for 2018-19 and 2019-20 before using the Champions League windows. scripts/qa/soccerCareerEurope2018.mjs covers 72 seasons, 382 European games, 3,009 reloads and the August restart. scripts/qa/soccerCareerEurope2020.mjs checks 78 seasons, 475 European games, 3,292 reloads and four conditional domestic date changes in 2020-21 and 2021-22. Confirmed 1,224 later league fixtures against two sources in scripts/qa/germanLeague2022.py. New 2022-23 and 2023-24 starts use the first 612, with both postponed Union fixtures in their original rounds. scripts/qa/soccerCareerEurope2022.mjs covers 72 seasons, 416 European games and 3,012 in-season reloads. scripts/qa/germanLeaguePhaseDates.py checks 378 European dates and 62 later cup ties for 2024-25 and 2025-26. New 2024-25 careers use 306 dated league fixtures and the 144-match European draw. scripts/qa/soccerCareerEurope2024.mjs checks 86 season runs, 375 live tables, 694 European matches and 2,400 reloads. Connect 2025-26, including the January postponements, and cover the other leagues. The --long check in scripts/qa/soccerCareerBundesliga.mjs covers two 12-season and two 13-season careers with 338 comparisons of archived records. Two injury branches preserved every prior season after rehab. The 2025-26 calendar counts all 306 league fixtures and moves a January clash only for an affected qualifier. Both sides, the outstanding games for Hamburg and Leverkusen, the later quarter-finals and April weekday restrictions are covered by scripts/qa/soccerCareerEurope2024.mjs. The knockout draw uses the same club-specific windows as the pending game and waits for outstanding fixtures before revealing scores. In the 2023-24 Bundesliga path, src/test/soccerGermanGroups.test.ts checks both February and March windows and an outstanding domestic match. The last eight stay hidden until both halves of the previous round finish. For 2022-23 check Frankfurt and Leipzig in the second set of ties, with 218 calendar checks covering both legs and the next draw. The 2021-22 cases include postponed fixtures for Mainz, Dortmund and Augsburg. The 524 live draw checks include March cup ties that must be confirmed before the return legs appear. The new 2021-22 bracket uses 28 February for the suspension notice. Three player careers also crossed all four seasons to 2024-25 with 30 archive comparisons. Three earlier academy careers also repeated 2020-21 through 2024-25 across 787 saved states. The six non-qualifying seasons had no invented campaign or draw. The 2020-21 checks moved Schalke, Bremen and Hertha fixtures only when their European schedule required it. Eight checks withheld European results during a pending domestic cup confirmation. Batch 95 replayed the 4 July 2020 domestic final and restored its result before displaying four August returns with scores hidden. The 40-season history kept 220 domestic and 140 European comparisons intact. In batch 96 Wolfsburg against Frankfurt moved to 20 April in five simulations with a German cup conflict and stayed on 22 April in 22 others. The full history matched 176 European archive checks over 40 seasons. Batch 97 passed 216 comparisons across 36 European season records starting in 2017, plus 220 domestic archive checks. Two source sets reproduced the historical draw pots. Batch 98 retained the original German replay comparisons and added 1,568 reads for the earlier qualifiers. The postponed Sportfreunde Lotte tie no longer revealed European scores before confirmation. Batch 99 preserved the historical replay checks and added 4,186 reads for 2013 and 2014. The 2013 Freiburg and Frankfurt fixtures moved only when the team's cup or qualifying dates required it. Batch 100. Hamburg and Hoffenheim fell between the two qualifying dates for Bayern and Gladbach respectively. The 2005 to 2017 source comparison passed. Previous calendar and draw comparisons passed before 6,016 new reads. Batch 101 preserved the earlier replay comparisons and added 6,249 save reads. Both delayed 2010-11 cup ties stayed on 19 January after 18 league matches. The independent 2008 coefficient comparison is preparatory only. Batch 102 retained the earlier replay comparisons, checked 6,300 additional save reads and preserved the same digest after correcting the delayed Milan return date. Batch 103 checked 6,210 additional reads for the early draws and 976 across two complete academy careers. The new draw marker is for new careers only. Batch 108 checked March last-16 results before and after the postponed August legs, with 208 save reads. The July cup cannot reveal the August outcomes. B298. Rechecked the three 2002/03 displaced cup venues and the four possible quarter-final clashes. Rejected the 11 March date for Wasquehal. The fourth-tier schedule is still incomplete. See scripts/qa/coupe2003Calendar.py.

### Evidence X012-1

X012.1 · X012.2

Aussie Rules keeps the current browser session playable when backup fails, shows a warning and retries on the next action. Both game modes protect another tab’s progress. NBA, NFL, MLB and NHL player setup now reads back changes and offers an explicit retry. A newer setup in another tab takes precedence. Soccer Career now unlocks play on a checked retry. scripts/qa/soccerCareerPokalCalendarBrowser.mjs confirms that a refused write keeps the kickoff save, the next attempt records just one result, and an older tab reopens the newer result. See src/test/soccerCareerSaveRetry.test.tsx for training and save status. Check remaining games and production devices.

### Evidence X005-1

X005.1 · X005.3

Club Manager matches accents and reordered names, lists loans out separately, shows hidden matches and reaches players past the first 50. Search can open the transfer listing, free agency or historical arrivals. The player’s original save is unavailable. Check other lists and the option to exclude loans.

### Evidence D66-5

D66.5 · X093.6

A professional with a partner can discuss changing clubs, affecting the relationship, morale and agent opportunities. Check longer-term commitments and shared household changes after signing.

### Evidence X106-4

X106.4 · X106.6

The first retro edition uses one archived 2005–06 squad per player. Match log lists earlier placements, skips and misses with matching clues. Review other editions and shared games separately.

## December scenarios

Check the linked actions together. Each range refers to the private December specification. Suggested tuning values need playtesting. A passing individual action does not establish that a full scenario works.

- [ ] **First minute and return** · L1870-1883 · [D01.1][r46] · [D01.5][r65] · [D42.6][r257] · [D78.1][r763] — Resume at a real decision. After finishing a season, open a replay or a roster challenge without altering the career.
- [ ] **Shared screens and controls** · L1884-1905 · [D05.1][r463] · [D83.3][r479] · [D83.5][r490] · [X118.1][r533] — Check all nine screen layouts, safe areas, long names, keyboard focus, ad clearance and optional motion. Fit a 928 px play area between the desktop rails. Check stacked comparisons at 320 px and at 200% text.
- [ ] **Trade finder** · L1906-1920 · [D32.1][r556] · [D32.2][r558] · [D32.3][r559] · [D32.4][r560] · [D32.5][r561] · [D32.6][r563] · [D33.1][r565] · [D33.5][r567] · [D34.1][r379] — Compare protected packages and three seasons of payroll. Remove an asset in another session and reject the stale deal. Repeat with a soccer reserve, fee and personal terms. Test interrupted deals and rollover.
- [ ] **Ratings and role fit** · L1921-1928 · [D12.1][r102] · [D12.4][r107] · [D13.5][r118] · [D14.5][r134] — Reproduce the illustrative striker score of 82.8 displayed as 83. Compare another role at equal minutes. Test tendencies, scouting uncertainty, short appearances and formula history without double counting skills.
- [ ] **Skill paths and trait counters** · L1929-1944 · [D15.1][r141] · [D15.3][r142] · [D15.6][r143] · [D16.1][r144] · [D16.2][r145] · [D16.4][r146] · [D16.5][r147] · [D16.6][r148] — Test earned credits, specialist limits and exclusions. Compare the same play with an active, absent, exhausted and countered trait. Check logs and prevent repeat rewards after reload.
- [ ] **Weekly development** · L1945-1950 · [D14.2][r125] · [D14.4][r130] · [D17.2][r151] · [D17.4][r163] · [D17.6][r167] — Compare a starter, reserve prospect, injured veteran and late bloomer. Reconcile weekly changes before and after a midweek reload and prevent duplicate growth in summer.
- [ ] **Live simulation** · L1951-1956 · [D40.1][r229] · [D40.2][r236] · [D40.5][r244] · [D42.1][r250] · [D42.3][r256] — At 68 minutes with a one-goal lead, invalidate a queued substitution and pause for a replacement. Reconcile events and statistics across simulation speeds. Stop on dismissal or loss of the manager job as specified.
- [ ] **Promises and league history** · L1957-1962 · [D66.1][r619] · [D22.1][r200] · [D22.2][r204] · [D45.1][r436] — Follow a three-start promise over five eligible matches through a loan, cup meeting and future interview. Switching competitions must preserve previous scores. Include all eligible award candidates.
- [ ] **Life and career transitions** · L1963-1972 · [D17.1][r149] · [D65.1][r611] · [D69.1][r640] · [D70.1][r641] · [D71.1][r642] — Compare commitments over a four-block week. Use both map and list to revisit a location. Track a youth clinic through staffing, operations and closure. Check that history and relationships survive retirement.
- [ ] **Short game rules** · L1973-1982 · [D72.4][r646] · [D72.5][r647] · [D73.1][r650] · [D73.5][r663] · [D74.3][r665] · [D74.4][r667] · [D77.1][r737] — Verify pool and reroll limits, supporting evidence for Bingo, spelling variants, name ambiguity, a stable daily frequency table, local reset time and spoiler-free sharing.
- [ ] **Replay and release checks** · L1983-1999 · [D01.1][r46] · [D46.1][r211] · [D84.4][r67] · [X118.5][r535] · [X118.7][r536] — Test the first 30 seconds, ten minutes and one, five, 25 and 100 seasons. Measure growth, turnover, fairness, load time and history size. Keep the seed, fixture, route, visible change, consequence, automation, layouts, save version and remaining risk for each action.
- [ ] **Reference notes and catalog scope** · L2000-2020 — Keep original action numbers and record which sports and modes support each behavior. Keep research references separate from evidence of working features.
- [ ] **Detailed register cases** · L2829-2835 — For each applicable check include valid and invalid input, cancel, retry and reload.
- [ ] **Coverage and sources** · L4394-4420 — Track editions, platforms, modes and screens. Include help, practice, pause, offseason, retirement and connection loss. Preserve original IDs and distinguish open research from verified consequences.

## August checks

Keep older criteria open until their behavior has been verified. An August requirement without a December action ID has its own check. Historical assessments are available from the August index. Each referenced range includes the original wording.

- [ ] [0 · Executive directive and non-negotiable principles](MASTER-BUILD-SPEC-2026-08.md#L8-L40)
  - [ ] [L10-16](MASTER-BUILD-SPEC-2026-08.md#L10-L16) · August requirement — Preserve the August context for product, architecture, roadmap and acceptance checks. Build the connected sports platform in layers, prioritizing accuracy and durable foundations.
  - [ ] [L18-23](MASTER-BUILD-SPEC-2026-08.md#L18-L23) · August requirement — Protect working features, inspect code, routes, data, components, styles, APIs, simulations, tests and deployment before redesign. Reuse shared systems.
  - [ ] [L24-27][r4] · X004.6 / X116.1 — Verify facts, version competition rules and check each game’s goal, rules, scoring, help, reporting and results.
  - [ ] [L28-29][r505] · X012.1 / X012.7 — Check long-session persistence and account sync when available. Tie movement, timing, input and animation to real outcomes.
  - [ ] [L30-33][r794] · X115.1 / X115.5 — Use non-cash rewards, family-safe moderation, privacy and ad defaults, useful pages and original implementation and branding.
  - [ ] [L34-37](MASTER-BUILD-SPEC-2026-08.md#L34-L37) · August requirement — Keep uncertain data out of verified results, require acceptance checks, support short and long sessions and maintain a connected experience.
- [ ] [1 · Product vision and layers](MASTER-BUILD-SPEC-2026-08.md#L41-L77)
  - [ ] [L43-50][r460] · D02.2 — Support sports knowledge, competition, careers, teams, arcade play and identity. Test understanding within ten seconds and quick completion within five minutes.
  - [ ] [L52-57][r676] · X109.4 / X108.2 — Retain grids, Connections, Higher or Lower, Career Path and missing-player lineups as entry examples.
  - [ ] [L58-62][r672] · X107.8 / X108.1 — Retain Rarity, Stat Line, Guess the Player, Alphabet Sprint and Clue Auction for short sessions.
  - [ ] [L64-65][r668] · D77.1 / D77.6 / D75.6 — Include daily games, streaks, standings, challenges, sharing, recurring competitions and daily score limits.
  - [ ] [L67-68][r47] · D01.1 — Retain persistent career, dynasty, front office, club, idle, conquest, card and draft games.
  - [ ] [L70-71][r711] · D79.2 / D79.4 — Preserve profiles, avatars, safe generated names, platform and sport ratings, honours, career and dynasty history, records, friends and rivalries.
  - [ ] [L73-74](MASTER-BUILD-SPEC-2026-08.md#L73-L74) · August requirement — Include live ticker, upcoming games, live and final scores, results, contextual news, team pages and sport hubs.
- [ ] [2 · Product north star](MASTER-BUILD-SPEC-2026-08.md#L78-L108)
  - [ ] [L80-86](MASTER-BUILD-SPEC-2026-08.md#L80-L86) · August requirement — Assess whether players experience an ongoing sports identity across the catalogue.
  - [ ] [L88-94][r701] · D77.1 / D77.6 / D80.5 — Support daily play, scores, profile creation, XP, streaks and friend challenges.
  - [ ] [L95-100][r682] · D76.1 / X080.8 — Include careers, management, drafting, collecting cards, territory play and tournaments in the longer journey.
  - [ ] [L101-105][r48] · D01.1 / D01.5 — Retain long worlds, compare histories across users and surface what changed on return.
- [ ] [3 · Current-product baseline and owner pain points](MASTER-BUILD-SPEC-2026-08.md#L109-L165)
  - [ ] [L111-115](MASTER-BUILD-SPEC-2026-08.md#L111-L115) · August requirement — Preserve the live catalogue, owner feedback and shared baseline covering the ticker, moderation, profiles, simulations, interactive games, conquest, drafts, data and indexing.
  - [ ] [L116-120](MASTER-BUILD-SPEC-2026-08.md#L116-L120) · August requirement — Verify current and upcoming ticker events, profile accuracy, safe generated leaderboard names, homepage headline length and poll engagement.
  - [ ] [L121-126][r90] · X013.3 / D81.1 / D81.5 / D27.1 — Cover Club Manager leagues, teams and eras, animated creation, custom membership, sandbox controls, coaching hires and stakeholder attitudes.
  - [ ] [L127-133][r322] · D34.6 / D28.5 / D28.3 / X029.4 — Connect contract talks, finances, facilities, XP and skill trees, media, dressing-room relationships and academy scouting.
  - [ ] [L134-140][r240] · D23.3 / D40.3 / D43.1 / D43.2 — Check flags, squad controls, tactics, position training, match visuals and outcomes, tables, brackets, era formats, substitutions and player management.
  - [ ] [L141-145][r550] · D31.1 / X052.3 / D68.1 — Expand front offices, college atmosphere, NIL and recruiting, draft presentation, career life and meaningful animation.
  - [ ] [L146-149][r364] · D23.1 — Reassess simplistic games, Rebuild, Stadium Tycoon and Wonderkid Factory. Test position rules.
  - [ ] [L150-154][r673] · X107.8 / D76.1 — Check puzzle supply, Rarity answer leakage, Sign the Player auctions, Fantasy Draft and Player Stock Market.
  - [ ] [L155-158][r683] · D76.1 — Extend Conquest including the five major soccer leagues, shared drafts and packs and keyboard, pointer and touch play.
  - [ ] [L159-162](MASTER-BUILD-SPEC-2026-08.md#L159-L162) · August requirement — Retain indexing of useful pages, ad readiness, one footer and a pipeline of new game concepts.
- [ ] [4 · Development strategy: reusable engines](MASTER-BUILD-SPEC-2026-08.md#L166-L203)
  - [ ] [L168-176][r91] · X013.3 / D79.6 — Reuse account, profile, username, avatar, achievement, experience and leaderboard services.
  - [ ] [L177-183][r738] · D77.1 / X113.7 — Share daily and puzzle logic, current and historical data, competitions, simulation and live feeds.
  - [ ] [L184-188][r328] · D34.6 / D28.5 — Reuse transfer and contract handling, staff and relationship logic, finances, careers and management.
  - [ ] [L189-193][r684] · D76.1 / X080.8 — Keep draft, card, pack, territory, arcade, news and event logic reusable across games.
  - [ ] [L194-200][r5] · X116.1 / X012.7 — Share moderation, reports, cloud saves, analytics, metadata and ad guardrails. Prefer sport configuration to duplicated logic.
- [ ] [5 · Repository-first execution rule](MASTER-BUILD-SPEC-2026-08.md#L204-L250)
  - [ ] [L206-217](MASTER-BUILD-SPEC-2026-08.md#L206-L217) · August requirement — Inventory package manager, framework, folders, navigation, API routes, schema, authentication, Supabase and fetching.
  - [ ] [L218-224](MASTER-BUILD-SPEC-2026-08.md#L218-L224) · August requirement — Inspect games, common layout, header, footer, ticker, analytics, ads and search components.
  - [ ] [L225-230](MASTER-BUILD-SPEC-2026-08.md#L225-L230) · August requirement — Review styles, tests, build and deployment configuration, environment settings and data imports.
  - [ ] [L232-237](MASTER-BUILD-SPEC-2026-08.md#L232-L237) · August requirement — Locate repeated logic, dead routes, unused or inconsistent components and private copies of shared game data.
  - [ ] [L238-242](MASTER-BUILD-SPEC-2026-08.md#L238-L242) · August requirement — Identify browser-only saves, fixed competition rules or rosters, missing indexes and slow pages.
  - [ ] [L244-247](MASTER-BUILD-SPEC-2026-08.md#L244-L247) · August requirement — Map refactors before removing anything. Mark planned game rework, deprecation or removal in the central registry and preserve existing games during review.
- [ ] [6 · Shared data model (player, team, league, season, competition)](MASTER-BUILD-SPEC-2026-08.md#L251-L359)
  - [ ] [L253-264][r789] · X113.4 — Normalize player records with a stable ID, canonical and display names, birth date, nationality, region and valid additional nationalities.
  - [ ] [L265-274][r526] · X005.2 / D73.3 — Retain preferred foot where relevant, primary and secondary roles, sport, current and historical teams, activity, career dates and seasons.
  - [ ] [L275-279][r108] · D12.4 / D34.6 — Retain ratings, potential, market value, applicable wages and available past valuations.
  - [ ] [L280-284][r521] · X004.6 / D73.2 / D73.3 — Keep avatar or image references, game eligibility, aliases, provenance and last verification time with the player.
  - [ ] [L286-294](MASTER-BUILD-SPEC-2026-08.md#L286-L294) · August requirement — Identify teams by ID, canonical and display names, sport, league ID and country.
  - [ ] [L295-301][r208] · D44.4 — Keep team region, city, stadium, colors, crest, founding date and previous names.
  - [ ] [L302-308][r209] · D44.4 / X113.7 — Preserve past leagues and rosters, reputation, finances, ownership, facilities and data provenance.
  - [ ] [L310-319](MASTER-BUILD-SPEC-2026-08.md#L310-L319) · August requirement — Keep a stable league ID, sport, country, region, current and historical names and each season’s member clubs.
  - [ ] [L320-324][r415] · D43.2 / D43.3 / D43.4 / X032.2 — Store season-specific competition, schedule, promotion, relegation, playoff and tiebreak rules.
  - [ ] [L326-333][r262] · D03.1 / X112.8 — Record season ID, start and end dates, era and applicable rules.
  - [ ] [L334-337][r263] · X113.7 / D03.1 — Connect each season to its competitions, member teams and snapshots of rosters and managers.
  - [ ] [L339-347][r426] · X032.2 — Identify a competition by ID, type, sport, season, participants and format.
  - [ ] [L348-354][r411] · D43.1 / D43.2 / D43.5 — Keep qualification, seeds, draw rules, schedule, tables, tiebreaks and knockout bracket together.
  - [ ] [L355-356][r421] · D43.5 / X032.2 — Version historical rules and cross-competition qualification or transfers.
- [ ] [7 · Data quality system](MASTER-BUILD-SPEC-2026-08.md#L360-L404)
  - [ ] [L362-372](MASTER-BUILD-SPEC-2026-08.md#L362-L372) · August requirement — Treat sports data errors as critical. Retain a source, independent verification status and High, Medium or Low confidence for each fact.
  - [ ] [L374-381](MASTER-BUILD-SPEC-2026-08.md#L374-L381) · August requirement — Record the last verification time and conflicting sources. Restrict high-confidence play to verified facts unless the game explicitly allows approximation.
  - [ ] [L383-389](MASTER-BUILD-SPEC-2026-08.md#L383-L389) · August requirement — Check for zero and future ages, missing teams, impossible positions, duplicate IDs and possible duplicate names. Preserve distinct namesakes.
  - [ ] [L390-393](MASTER-BUILD-SPEC-2026-08.md#L390-L393) · August requirement — Check league and team alignment, active and retired pools, historical era and impossible goalkeeper or midfield assignments.
  - [ ] [L394-401](MASTER-BUILD-SPEC-2026-08.md#L394-L401) · August requirement — Before every data release, reject negative market values and salaries, impossible statistics, duplicate competition entries and missing countries or flags.
- [ ] [8 · Country and region display](MASTER-BUILD-SPEC-2026-08.md#L405-L418)
  - [ ] [L407-410](MASTER-BUILD-SPEC-2026-08.md#L407-L410) · August requirement — Show appropriate national flags alongside country identification, including soccer.
  - [ ] [L411-413][r356] · D29.1 / X029.1 — Group academy countries by region or continent. Support separate country and region filters.
  - [ ] [L415](MASTER-BUILD-SPEC-2026-08.md#L415) · August requirement — Provide a readable country name in text or an accessible label, including wherever a flag stands alone visually.
- [ ] [9 · Live sports ticker](MASTER-BUILD-SPEC-2026-08.md#L419-L499)
  - [ ] [L421-432](MASTER-BUILD-SPEC-2026-08.md#L421-L432) · August requirement — Distinguish upcoming, starting soon, live, halftime or intermission, delayed or postponed, final and cancelled events on the compact strip.
  - [ ] [L434-446](MASTER-BUILD-SPEC-2026-08.md#L434-L446) · August requirement — Check the Barcelona and Real Madrid examples with a 3 PM start, a 1–0 halftime score, 1–0 at minute 62 and a 2–1 final.
  - [ ] [L448-454](MASTER-BUILD-SPEC-2026-08.md#L448-L454) · August requirement — Include the sport icon, competition and team names. Use team logos only where rights and availability allow.
  - [ ] [L455-461](MASTER-BUILD-SPEC-2026-08.md#L455-L461) · August requirement — Show the score, period, clock, status, upcoming start time and eventual result. Open the right event from the ticker.
  - [ ] [L462-467](MASTER-BUILD-SPEC-2026-08.md#L462-L467) · August requirement — Filter by sport and support followed teams. Refresh real provider data and explain staleness without relying on hand-written fixtures.
  - [ ] [L469-479](MASTER-BUILD-SPEC-2026-08.md#L469-L479) · August requirement — Keep stable event IDs with sport, league, season, both teams, start time and status.
  - [ ] [L480-486](MASTER-BUILD-SPEC-2026-08.md#L480-L486) · August requirement — Retain period, game clock, both scores, venue, data provider and last update time on each event.
  - [ ] [L488-496](MASTER-BUILD-SPEC-2026-08.md#L488-L496) · August requirement — Rank favorite teams first, then live, starting soon and major events, followed by the selected sport and other upcoming events.
- [ ] [10 · Global site layout / shared shell](MASTER-BUILD-SPEC-2026-08.md#L500-L531)
  - [ ] [L502-508](MASTER-BUILD-SPEC-2026-08.md#L502-L508) · August requirement — Use a shared shell across routes. Put the ticker and navigation before optional breadcrumbs and main content.
  - [ ] [L509-516][r6] · X116.1 — Follow the content with game controls, help, reporting, related games and safe ad space. Render exactly one shared footer on game routes.
  - [ ] [L518-528](MASTER-BUILD-SPEC-2026-08.md#L518-L528) · August requirement — Share the app shell, header, ticker, breadcrumbs, content container, global footer, ad slot, report button, help button and profile menu.
- [ ] [11 · Home page](MASTER-BUILD-SPEC-2026-08.md#L532-L573)
  - [ ] [L534-539][r739] · D77.1 — Give today’s recommendations a clear priority over the full catalogue.
  - [ ] [L541-542][r49] · D01.1 / D01.3 — Offer a direct return to unfinished games and long saves with the correct slot.
  - [ ] [L544-548](MASTER-BUILD-SPEC-2026-08.md#L544-L548) · August requirement — Retain distinct destinations for live sports and events, challenges and multiplayer.
  - [ ] [L550-557][r473] · X002.4 — Keep careers and dynasties, popular flagship games and recent releases easy to find. Review placement against the current Home design.
  - [ ] [L559-560][r456] · D02.1 / D05.5 — Let a player reach sports and their hubs. Keep their list, focus and scroll position on return.
  - [ ] [L562-563][r716] · D77.6 / D79.6 — Provide a concise profile summary with streak, Ball IQ, rank and achievements.
  - [ ] [L565-570](MASTER-BUILD-SPEC-2026-08.md#L565-L570) · August requirement — Keep the headline short. Retain the free games example in the source and place legal disclosures in their footer or legal destination.
- [ ] [12 · User identity system (usernames)](MASTER-BUILD-SPEC-2026-08.md#L574-L608)
  - [ ] [L576-584](MASTER-BUILD-SPEC-2026-08.md#L576-L584) · August requirement — Generate a random safe username for each new account. Retain the four example name patterns in the source.
  - [ ] [L586-592](MASTER-BUILD-SPEC-2026-08.md#L586-L592) · August requirement — Check collisions deterministically. Reject offensive combinations, impersonation of protected figures, sexual or violent language and slurs, even from safe dictionary fragments.
  - [ ] [L594-600](MASTER-BUILD-SPEC-2026-08.md#L594-L600) · August requirement — Offer later customization with profanity, slur, impersonation, reserved-name and duplicate checks.
  - [ ] [L602-605][r803] · X115.5 / X115.8 — Temporarily hide a reported unacceptable name, assign a safe replacement and notify the player.
- [ ] [13 · Profile system](MASTER-BUILD-SPEC-2026-08.md#L609-L669)
  - [ ] [L611-619][r466] · X001.4 — Show the avatar, username, level, Ball IQ, favorite sports and title or badge in the profile header.
  - [ ] [L621-625][r756] · D77.6 — Show the current streak, played-today status, world rank and daily score.
  - [ ] [L627-634](MASTER-BUILD-SPEC-2026-08.md#L627-L634) · August requirement — Calculate lifetime plays, wins, XP, best score, best finish, most-played game and favorite sport from saved records.
  - [ ] [L636-644][r717] · D79.6 — List recent games with result, score, time and date. Show badges and the trophy cabinet.
  - [ ] [L646-655][r80] · X003.6 — Show active and retired player careers, career records, current manager saves, championships, manager level and front-office history.
  - [ ] [L657-664][r448] · D45.5 — Show Conquest territories and best campaign alongside social access to friends, rivals and challenges.
  - [ ] [L666][r757] · D77.6 — Derive every profile value from authoritative records and share the same streak across pages.
- [ ] [14 · Ball IQ](MASTER-BUILD-SPEC-2026-08.md#L670-L695)
  - [ ] [L672-680](MASTER-BUILD-SPEC-2026-08.md#L672-L680) · August requirement — Use Ball IQ for global knowledge. Keep game scores, XP, normalized skill and global IQ separate. Check that long simulations cannot drown out quick trivia.
  - [ ] [L682-692](MASTER-BUILD-SPEC-2026-08.md#L682-L692) · August requirement — Assess soccer, NBA, NFL, MLB, NHL, WNBA, college and general sports IQ from validated performance in appropriate games.
- [ ] [15 · Streak system](MASTER-BUILD-SPEC-2026-08.md#L696-L722)
  - [ ] [L698-704][r758] · D77.6 — Use one streak calculation with a defined time zone and cutoff. Cover late scores, missed days and time zone changes.
  - [ ] [L705-706][r759] · D77.6 — Prevent duplicate streak credit on refresh and preserve progress during account migration.
  - [ ] [L708-711][r760] · D77.6 — Show current, longest and historical streaks.
  - [ ] [L713-719][r514] · D77.6 / X012.8 — Test both sides of midnight, daylight saving, multiple tabs, offline reconnection and duplicate submissions.
- [ ] [16 · Achievement system](MASTER-BUILD-SPEC-2026-08.md#L723-L759)
  - [ ] [L725-733][r718] · D79.6 / D77.6 — Make reusable achievements for the first play and win, 7-, 30- and 100-day streaks and 1,000 games.
  - [ ] [L734-741][r712] · D79.2 — Check rare answers, first in a game, first in a sport, world top 100, first and third championships, Hall of Fame and a dynasty championship.
  - [ ] [L742-745][r719] · D79.6 — Check all soccer dailies, ten sports, beating the boss and a perfect game.
  - [ ] [L747-756][r720] · D79.6 — Record each achievement’s ID, title, description, icon, trigger, XP, rarity, visibility and unlock date.
- [ ] [17 · Global game contract](MASTER-BUILD-SPEC-2026-08.md#L760-L799)
  - [ ] [L762-770][r740] · D77.1 / D77.3 — Require a unique game ID, name, sports, category, difficulty, daily support and unlimited support where applicable.
  - [ ] [L771-774](MASTER-BUILD-SPEC-2026-08.md#L771-L774) · August requirement — Check instructions, scoring rules, results and leaderboard credit in every game.
  - [ ] [L775-776][r7] · X116.1 — Reach report submission from every game and verify the analytics events independently.
  - [ ] [L777-781][r498] · X011.1 — Test a mobile layout, applicable keyboard controls, loading, failure recovery and restart.
  - [ ] [L782-784](MASTER-BUILD-SPEC-2026-08.md#L782-L784) · August requirement — Verify result sharing, related games and search metadata on every route.
  - [ ] [L786-789](MASTER-BUILD-SPEC-2026-08.md#L786-L789) · August requirement — Expose compatible startGame, submitAction and finishGame functions across games.
  - [ ] [L790-796](MASTER-BUILD-SPEC-2026-08.md#L790-L796) · August requirement — Use the same contract for calculateScore, validateResult, recordResult, getShareText and getGameStats.
- [ ] [18 · Game help / question mark system](MASTER-BUILD-SPEC-2026-08.md#L800-L816)
  - [ ] [L802-807][r651] · D73.1 — Open How to Play from a consistent question mark. Explain the objective, controls and scoring.
  - [ ] [L808-813][r741] · D77.1 / D77.3 — Give examples, daily and unlimited differences, accessibility instructions and special rules. Test Rarity, Auction, Bingo and Draft with new players.
- [ ] [19 · Report issue system](MASTER-BUILD-SPEC-2026-08.md#L817-L865)
  - [ ] [L819][r8] · X116.1 — Open and submit a report from every game, including direct routes and error screens.
  - [ ] [L821-836][r27] · X116.3 — Keep all fifteen report reasons, including difficulty, historical data and feature suggestions.
  - [ ] [L838][r30] · X116.4 — The current form requires a description. Review optional text for reports whose attached data can reproduce an issue.
  - [ ] [L840-849][r9] · X116.1 / X116.2 — Respect the diagnostic choice, use anonymous context and keep game-specific identifiers separate from account identity.
  - [ ] [L851-855][r31] · X116.5 — Combine game, status and priority filters. See August 123 for all values.
  - [ ] [L856-859][r39] · X116.7 / X116.8 — Preserve assignment, comments, verification and fix reference. A fix reference alone cannot prove which build was tested.
  - [ ] [L860][r28] · X116.3 — Break down reports by reason and game. Retain broader dashboard requirements in August D142–D145.
  - [ ] [L862][r10] · X116.1 / X116.2 / X116.4 — Verify durable storage before displaying success. Exercise relay failure and direct fallback.
- [ ] [20 · Analytics](MASTER-BUILD-SPEC-2026-08.md#L866-L900)
  - [ ] [L868-876][r671] · X107.3 — Check analytics for start, first action, hint, failed attempt, completion, score, abandonment and share.
  - [ ] [L877-883][r11] · X116.1 — Check account creation, login, return, save, load and report events. Count ad views only where technically and legally appropriate.
  - [ ] [L884-887][r721] · D82.1 / D79.6 — Verify multiplayer invitations, accepted challenges, achievements and level increases.
  - [ ] [L889-895](MASTER-BUILD-SPEC-2026-08.md#L889-L895) · August requirement — Include the event time, anonymous or session identifier, authenticated user ID when applicable, game ID, sport and game version.
  - [ ] [L897](MASTER-BUILD-SPEC-2026-08.md#L897) · August requirement — Use sampling or aggregation where cost or privacy warrants it.
- [ ] [21 · SEO / indexing page clusters](MASTER-BUILD-SPEC-2026-08.md#L901-L935)
  - [ ] [L903-909](MASTER-BUILD-SPEC-2026-08.md#L903-L909) · August requirement — Require working play, instructions and rules for indexable game pages. Avoid generating pages solely to influence rankings.
  - [ ] [L910-913](MASTER-BUILD-SPEC-2026-08.md#L910-L913) · August requirement — Give each valuable page distinct metadata, useful internal links, a correct canonical and accurate structured data where applicable.
  - [ ] [L915-923](MASTER-BUILD-SPEC-2026-08.md#L915-L923) · August requirement — Evaluate the eight suggested game hubs for NBA, NFL, soccer, MLB, NHL, WNBA, college football and college basketball.
  - [ ] [L924-932](MASTER-BUILD-SPEC-2026-08.md#L924-L932) · August requirement — Check soccer and NBA trivia, sports grids, Soccer Manager, NBA and NFL management and Soccer Career against the suggested routes. Only index pages with substantial original value.
- [ ] [22 · Indexing audit](MASTER-BUILD-SPEC-2026-08.md#L936-L957)
  - [ ] [L938-944](MASTER-BUILD-SPEC-2026-08.md#L938-L944) · August requirement — Check HTTP 200, indexing permission, canonical URL, appropriate sitemap inclusion and discoverable internal links on every valuable page.
  - [ ] [L945-950](MASTER-BUILD-SPEC-2026-08.md#L945-L950) · August requirement — Check unique titles and descriptions, one logical H1, server and client rendering, working gameplay and mobile access.
  - [ ] [L951-954](MASTER-BUILD-SPEC-2026-08.md#L951-L954) · August requirement — Find orphans and duplicate URL variants. Investigate exclusions individually before classifying them as defects.
- [ ] [23 · AdSense / ad safety](MASTER-BUILD-SPEC-2026-08.md#L958-L985)
  - [ ] [L960-968](MASTER-BUILD-SPEC-2026-08.md#L960-L968) · August requirement — Make ads visually distinct and secondary. Separate them from play and repeated controls. Reject obstructive overlays and placements likely to cause accidental taps.
  - [ ] [L970-975](MASTER-BUILD-SPEC-2026-08.md#L970-L975) · August requirement — Review placements between content sections, below results or instructions, around related games and at natural breaks.
  - [ ] [L977-982](MASTER-BUILD-SPEC-2026-08.md#L977-L982) · August requirement — Reject imitation Play or Next buttons, ads inside repeated controls, forced clicks and deceptive interstitial loops.
- [ ] [24 · Casino decision](MASTER-BUILD-SPEC-2026-08.md#L986-L1011)
  - [ ] [L988-995](MASTER-BUILD-SPEC-2026-08.md#L988-L995) · August requirement — Keep real-money casino and wagering features out of the family product. Account for young players, advertising policies, law and reputation.
  - [ ] [L997-1003][r729] · X082.1 / X083.7 — Review cosmetic and virtual packs, mystery lockers, non-cash wheels, achievement chests and draft reveals as reward formats.
  - [ ] [L1005-1008](MASTER-BUILD-SPEC-2026-08.md#L1005-L1008) · August requirement — Forbid deposits, withdrawals, cash wagering and points mechanics that closely imitate real-money gambling.
- [ ] [25 · Club Manager 2.0 flagship pillars](MASTER-BUILD-SPEC-2026-08.md#L1012-L1041)
  - [ ] [L1014-1016](MASTER-BUILD-SPEC-2026-08.md#L1014-L1016) · August requirement — Use Club Manager as the management reference. Check depth, correctness, realism and presentation in playable seasons.
  - [ ] [L1018-1026](MASTER-BUILD-SPEC-2026-08.md#L1018-L1026) · August requirement — Cover club operations, manager, staff, squad, transfers, contracts, tactics and matches in one continuing save.
  - [ ] [L1027-1033](MASTER-BUILD-SPEC-2026-08.md#L1027-L1033) · August requirement — Carry board, fan, finance, facilities, academy, scouting and media decisions into subsequent matches and seasons.
  - [ ] [L1034-1038](MASTER-BUILD-SPEC-2026-08.md#L1034-L1038) · August requirement — Exercise domestic and international management, career progression, historical rules and the wider simulated world.
- [ ] [26 · Club Manager save setup](MASTER-BUILD-SPEC-2026-08.md#L1042-L1084)
  - [ ] [L1044-1045][r264] · D03.1 — Pick the starting season. Keep its teams and rules in that save after other seasons are opened.
  - [ ] [L1046][r278] · D03.2 — Choose a club and carry the selection through job confirmation, including clubs in edited leagues.
  - [ ] [L1047-1050](MASTER-BUILD-SPEC-2026-08.md#L1047-L1050) · August requirement — Keep manager selection, nationality, preferred foot and style separate from the settings for a created athlete.
  - [ ] [L1051](MASTER-BUILD-SPEC-2026-08.md#L1051) · August requirement — Use the selected currency on contracts, transfers, finances and historical summaries.
  - [ ] [L1052-1053][r281] · D03.3 — Set and preview transfer realism and negotiation difficulty independently.
  - [ ] [L1054-1055][r282] · D03.3 — Distinguish board strictness from supporter expectations when presenting job difficulty.
  - [ ] [L1056-1058][r283] · D03.3 — Keep individual choices for injury severity, financial difficulty and academy difficulty.
  - [ ] [L1059](MASTER-BUILD-SPEC-2026-08.md#L1059) · August requirement — Preserve the youth generation setting across seasons and different jobs.
  - [ ] [L1060][r279] · D03.2 — A manager can opt out of international job offers. Retain the choice after a move.
  - [ ] [L1061](MASTER-BUILD-SPEC-2026-08.md#L1061) · August requirement — Offer god mode separately and keep its rules clear on loading and sharing.
  - [ ] [L1062][r791] · X113.7 — Let the manager choose custom rosters. Preserve their versions after reload and future data updates.
  - [ ] [L1063](MASTER-BUILD-SPEC-2026-08.md#L1063) · August requirement — Keep a transfer-free mode distinct from strict negotiations. Check both user and simulated clubs.
  - [ ] [L1064-1068](MASTER-BUILD-SPEC-2026-08.md#L1064-L1068) · August requirement — Offer real and fictional managers. Derive a real manager’s attributes from the selected profile and era.
  - [ ] [L1070-1076](MASTER-BUILD-SPEC-2026-08.md#L1070-L1076) · August requirement — A created manager retains face, skin, hair, facial hair and clothes. Verify the same look on every screen.
  - [ ] [L1077-1081](MASTER-BUILD-SPEC-2026-08.md#L1077-L1081) · August requirement — Retain nationality, age, tactical style, personality and skill distribution on a created manager. Verify their effects.
- [ ] [27 · Club Manager manager attributes](MASTER-BUILD-SPEC-2026-08.md#L1085-L1108)
  - [ ] [L1087-1092][r339] · D25.5 — Distinguish tactical IQ, attacking and defensive coaching, player development and youth development.
  - [ ] [L1093-1098][r340] · D25.5 — Test separate decisions affected by scouting, negotiation, man management, motivation, media handling and adaptability.
  - [ ] [L1099-1105][r341] · D25.5 — Keep discipline, recruitment, finance, medical awareness and reputation distinct. Use a clear scale such as 0 to 100 for all manager attributes.
- [ ] [28 · Manager XP / skill tree](MASTER-BUILD-SPEC-2026-08.md#L1109-L1136)
  - [ ] [L1111-1116][r287] · D25.5 / D27.1 / X029.6 — Award manager experience for wins, trophies, met objectives, player gains and youth promotions.
  - [ ] [L1117-1122][r342] · D25.5 — Reward financial results, successful deals, derbies, European success, rebuilding and exceeding expectations.
  - [ ] [L1124-1131][r343] · D25.5 — Retain all seven skill paths covering tactics, recruitment, negotiation, youth, man management, finance and media.
  - [ ] [L1133][r344] · D25.5 — Compare the same situation before and after spending each skill point. Identify its gameplay effect.
- [ ] [29 · Club Manager staff](MASTER-BUILD-SPEC-2026-08.md#L1137-L1174)
  - [ ] [L1139-1145][r337] · D25.4 / D26.2 — Support an assistant manager and coaches for attack, defence, goalkeeping, fitness and set pieces.
  - [ ] [L1146-1152][r345] · D26.1 / D26.2 — Recruit a lead scout, youth scout, academy director, analyst, medical director, physiotherapist and sports scientist.
  - [ ] [L1154-1159][r346] · D26.1 / D26.3 / D26.6 — Check each candidate’s attributes, salary, age, potential and personality.
  - [ ] [L1160-1163][r347] · D26.1 / D26.6 — Track loyalty, contract term, reputation and the relationship with the manager across seasons.
  - [ ] [L1165-1169][r355] · D26.5 — Handle competing offers, departures, extensions and counteroffers. Keep staff roles and commitments current after each decision.
  - [ ] [L1170-1171][r354] · D26.4 / D26.5 — Support promotions and dismissal. Check which position becomes vacant and who takes over its duties.
- [ ] [30 · Club Manager board objectives](MASTER-BUILD-SPEC-2026-08.md#L1175-L1209)
  - [ ] [L1177-1182][r288] · D27.1 — Track league finish, cup progress and continental performance independently.
  - [ ] [L1183-1185][r289] · D27.1 / X029.6 — Measure squad age, nationality targets and youth minutes separately.
  - [ ] [L1186-1192][r290] · D27.1 — Distinguish transfer profit, elite signings, potential targets, financial balance, wage control, sponsorship and brand growth.
  - [ ] [L1194-1198][r284] · D03.3 / D27.1 — Show the four objective ratings Good, Neutral, Difficult and Severe.
  - [ ] [L1200-1203][r291] · D27.1 / D27.2 — Test three signings aged 25 or younger, two at 90 or higher potential, and recruitment from Spain. Confirm who counts.
  - [ ] [L1204-1206][r292] · D27.1 / D27.2 — Test an 8% wage cut, the Champions League quarterfinal and a single sale of at least €50 million at their exact thresholds.
- [ ] [31 · Fan / board / player sentiment](MASTER-BUILD-SPEC-2026-08.md#L1210-L1230)
  - [ ] [L1212-1217][r307] · D27.4 — Separate board confidence, fan approval, player morale, staff morale and ownership confidence.
  - [ ] [L1219-1227][r308] · D27.4 / D45.6 — Explain competing reactions. In the veteran sale example the board gains 20, fans lose 30 and players lose 10. Keep the numbers as a scenario.
- [ ] [32 · Finance system](MASTER-BUILD-SPEC-2026-08.md#L1231-L1268)
  - [ ] [L1233-1239][r329] · D28.5 — Project daily, weekly and monthly revenue for match tickets, season tickets, concessions, merchandise and sponsors.
  - [ ] [L1240-1243][r330] · D28.5 — Account for media rights, prize money, transfer sales and other competition receipts without double counting.
  - [ ] [L1245-1252][r331] · D28.5 — Charge player wages, staff wages, travel, stadium, training, academy and medical expenses.
  - [ ] [L1253-1256][r332] · D28.5 / D34.3 — Retain scouting, bonuses, outstanding transfer installments and facility maintenance on the expense schedule.
  - [ ] [L1258-1265][r333] · D28.5 — Reconcile current and projected cash, monthly burn, annual outlook, wages, transfer gains or losses and sponsorship value.
- [ ] [33 · Ticketing / concessions / sponsors](MASTER-BUILD-SPEC-2026-08.md#L1269-L1290)
  - [ ] [L1271-1274][r317] · D28.1 — Set regular, premium or VIP and season ticket prices independently.
  - [ ] [L1275-1276](MASTER-BUILD-SPEC-2026-08.md#L1275-L1276) · August requirement — Offer separate controls for concessions and merchandise prices.
  - [ ] [L1277-1285][r324] · D28.4 — Compare sponsors by payout, duration, prestige, local to global reach, fan perception and board fit.
  - [ ] [L1287][r325] · D28.4 — Use fictional brands for reputational and ethical choices. Avoid attributing fictional misconduct to actual brands.
- [ ] [34 · Facilities](MASTER-BUILD-SPEC-2026-08.md#L1291-L1315)
  - [ ] [L1293-1298][r319] · D28.2 / D28.3 — Keep stadium, training ground, academy, medical and recovery facilities distinct on a scale from 0 to 10.
  - [ ] [L1299-1303](MASTER-BUILD-SPEC-2026-08.md#L1299-L1303) · August requirement — Also track dressing room, recruitment, analytics, scouting and youth facilities separately.
  - [ ] [L1305-1310][r320] · D28.2 / D28.3 / D28.5 — Model cost, upkeep and performance changes for each level. Account for construction time and diminishing returns where relevant.
  - [ ] [L1312](MASTER-BUILD-SPEC-2026-08.md#L1312) · August requirement — Set starting infrastructure by club circumstances, including advanced facilities for major sides and limited provision at smaller clubs.
- [ ] [35 · Transfer engine](MASTER-BUILD-SPEC-2026-08.md#L1316-L1361)
  - [ ] [L1318-1324][r380] · D34.1 — Keep the valuation, user bid, counter, history, club relationship and advisor estimate together through negotiation rounds.
  - [ ] [L1325-1327][r386] · D34.5 / D34.6 — Check player willingness, contract terms and add-ons before completing a deal.
  - [ ] [L1329-1334][r381] · D34.1 / D34.2 / D34.3 / D34.4 / D34.5 / X030.5 — Support fees, installments, sell-on shares, eligible player swaps and add-ons in the club agreement.
  - [ ] [L1335-1336][r395] · X030.4 — Handle buy-back and sell-back rights separately and identify the party entitled to exercise each.
  - [ ] [L1337-1340][r394] · D35.4 / D35.5 — Distinguish a plain loan, a purchase option and a mandatory purchase with an enforceable trigger.
  - [ ] [L1341][r403] · D37.3 — Check release terms during negotiations between clubs.
  - [ ] [L1342-1346][r182] · D34.6 / X023.1 / X023.6 — Negotiate salary, signing bonus, length and squad role with the player.
  - [ ] [L1347-1352][r186] · D34.5 / D34.6 / D37.3 / X023.5 — Carry appearance, goal, trophy and loyalty payments, release clause and agent fee into the signed agreement.
  - [ ] [L1354-1358][r382] · D34.1 — A very low offer can cause rejection, damage trust, end talks or stop a club from negotiating again.
- [ ] [36 · Financial advisor](MASTER-BUILD-SPEC-2026-08.md#L1362-L1380)
  - [ ] [L1364-1368][r334] · D34.1 / D28.5 — Give a market range, sensible purchase range, maximum acceptable fee and risk assessment as distinct estimates.
  - [ ] [L1370-1375][r383] · D34.1 — Keep the advisor’s range optional. With a €60 million market value and €120–160 million guidance, allow an €80 million bid.
  - [ ] [L1377][r114] · D12.6 / D34.1 — Compare fee estimates under weak and strong scouting. Check accuracy against the underlying valuation.
- [ ] [37 · Scouting](MASTER-BUILD-SPEC-2026-08.md#L1381-L1397)
  - [ ] [L1383-1387][r357] · D29.1 / D29.2 / X029.1 / X029.2 — Separate general accuracy from youth, region and position specializations when assigning scouts.
  - [ ] [L1388-1390][r115] · D12.6 / D14.1 / D14.5 — Evaluate recognition of current ability, potential and personality independently.
  - [ ] [L1392-1394][r116] · D12.6 / D14.5 / D14.6 — Compare reports across repeated assignments. A level 0 scout can be wrong and a level 10 scout retains some uncertainty.
- [ ] [38 · Academy](MASTER-BUILD-SPEC-2026-08.md#L1398-L1418)
  - [ ] [L1400-1408][r358] · D29.1 / D29.2 / X029.1 / X029.2 — Combine country, region, position, age, physical and technical profiles, potential and play style in academy scouting.
  - [ ] [L1410-1415][r119] · D14.1 / D29.4 — Show the current estimate, upside range, personality, development trend and scout confidence together.
- [ ] [39 · Squad page](MASTER-BUILD-SPEC-2026-08.md#L1419-L1446)
  - [ ] [L1421-1423][r529] · X005.6 — Make age and position available in each squad row or card.
  - [ ] [L1424-1425][r103] · D12.1 / D12.4 / D12.6 — Show match OVR next to its base and mark potential as the scouting estimate. Verify the player row and expanded view.
  - [ ] [L1426-1429][r387] · D34.6 / D35.2 — Include the agreed role, wages, contract and morale on each player card.
  - [ ] [L1430][r113] · D12.5 — Keep fitness separate from the rolling grade and permanent skill development.
  - [ ] [L1431][r531] · X006.4 / X006.6 — Compare season average and up to five rated appearances. Show the sample size when a player has fewer than five.
  - [ ] [L1432-1433](MASTER-BUILD-SPEC-2026-08.md#L1432-L1433) · August requirement — Show current availability and the national flag. Unknown nationality needs a neutral fallback.
  - [ ] [L1435-1436][r109] · D12.4 / X006.4 — Open a player to see the grades behind the recent average, the match adjustment and the effect on value.
  - [ ] [L1437-1440][r388] · D34.6 / D35.2 — Expand the row to distinguish morale from satisfaction with wages, playing time and role.
  - [ ] [L1441](MASTER-BUILD-SPEC-2026-08.md#L1441) · August requirement — Include transfer interest in player details.
  - [ ] [L1443][r491] · D83.5 — Check squad row spacing and readability at large text sizes.
- [ ] [40 · Tactics](MASTER-BUILD-SPEC-2026-08.md#L1447-L1473)
  - [ ] [L1449-1451][r365] · X025.1 / D23.1 — Change formation and positioning independently of who occupies the spots.
  - [ ] [L1452-1453][r105] · D12.2 / X026.6 — Give each player a role and an on-field duty. Check who inherits instructions after a swap.
  - [ ] [L1454-1456][r372] · X026.5 / D24.3 — Control team width, mentality and pressing. Distinguish team width from an individual instruction to stay wide.
  - [ ] [L1457-1458][r117] · D13.2 — Keep team tempo and passing separate from any one player’s risk preference.
  - [ ] [L1459-1460][r371] · D24.2 / D24.4 / X026.7 — Test the defensive line and marking assignments separately and in combination.
  - [ ] [L1461-1463][r370] · D24.1 / X026.1 / X026.4 — Allow creative freedom, attacking runs and build-up choices with visible effects.
  - [ ] [L1465-1470][r366] · D23.1 / X025.3 / X025.4 — Retain extreme shapes. Test ten outfield players high up the pitch for greater threat and exposure in transition.
- [ ] [41 · Substitutions](MASTER-BUILD-SPEC-2026-08.md#L1474-L1496)
  - [ ] [L1476-1479][r237] · D40.2 — Put the starting XI, bench and reserves together in the bottom panel during substitution decisions.
  - [ ] [L1481-1485][r238] · D23.2 / D40.2 — Choose two players and validate eligibility before a swap or queued substitution. Keep the current XI if it fails.
  - [ ] [L1487-1493](MASTER-BUILD-SPEC-2026-08.md#L1487-L1493) · August requirement — Rank substitution options by matching position, compatible role, fitness, tactical need, morale and card status.
- [ ] [42 · Position change / training](MASTER-BUILD-SPEC-2026-08.md#L1497-L1516)
  - [ ] [L1499-1506][r164] · D17.5 — Train toward a primary, secondary or entirely new position. Require sustained training before conversion.
  - [ ] [L1508-1513][r165] · D17.5 — Check effects from aptitude, age, similarity between positions, training quality and coaching quality independently.
- [ ] [43 · Match center](MASTER-BUILD-SPEC-2026-08.md#L1517-L1550)
  - [ ] [L1519-1526][r228] · D39.6 / D42.1 — Unify Play Match and Watch Live. Quick Sim returns full statistics immediately. Watch runs the live event feed and animation for the same result.
  - [ ] [L1528-1531][r230] · D40.1 / D40.2 / D40.3 / D40.4 — Pause Manage, change tactics and resume. Confirm that the simulation and major events still agree.
  - [ ] [L1533-1547][r245] · D40.5 — Check possession, shots, shots on target, xG when available, corners, fouls, both card types, offsides, passes, substitutions, saves, tackles and interceptions.
- [ ] [44 · Live match presentation](MASTER-BUILD-SPEC-2026-08.md#L1551-L1576)
  - [ ] [L1553-1558](MASTER-BUILD-SPEC-2026-08.md#L1553-L1558) · August requirement — Check player name or number labels, movement between zones and a ball that tracks the player interaction.
  - [ ] [L1559-1571][r251] · D42.1 — Animate passes, dribbles, tackles, shots, keeper saves, corners, throw-ins, fouls, cards, substitutions, injuries, penalties and goal celebrations.
  - [ ] [L1573][r249] · D40.6 — Simulate the entire fixture and focus animation on the meaningful passages.
- [ ] [45 · Event timeline](MASTER-BUILD-SPEC-2026-08.md#L1577-L1597)
  - [ ] [L1579-1588][r252] · D42.1 / D42.4 — Keep the example timeline from the ninth-minute shot through corner, booking, goal, interval, substitution, penalty, save and final whistle.
  - [ ] [L1590-1594][r258] · X009.7 — Attach stoppage time to the event clock, including 45+2 and 90+5. Keep the timeline chronological.
- [ ] [46 · Competitions engine](MASTER-BUILD-SPEC-2026-08.md#L1598-L1629)
  - [ ] [L1600-1602][r427] · X032.2 — Keep the rules version for each competition and season in its history. Test two eras open at once.
  - [ ] [L1604-1607][r431] · X032.3 — Test groups, league phases and round robins separately, including how many matches each side plays.
  - [ ] [L1608-1611][r424] · X032.1 / X032.7 — Track venue order through home and away, single and two leg knockout ties. Confirm the correct leg decides each tie.
  - [ ] [L1612-1614][r417] · D43.3 / D43.4 / X032.6 — Play the required dates before a division swap. Confirm each club has exactly one league next season.
  - [ ] [L1615-1616][r425] · X032.1 / X032.2 — Test an aggregate draw under both historical away goals and modern tiebreak rules.
  - [ ] [L1617-1618][r432] · X032.4 / X032.6 — Test seeded draws, coefficients and pots against that season’s format.
  - [ ] [L1619-1620][r422] · D43.5 — Follow qualification and elimination across competitions. A place in the next event must come from a recorded result.
  - [ ] [L1622-1626][r428] · X032.2 / X032.3 — Verify the transition from 32 clubs in eight groups to 36 clubs in one league. For 2026/27 check eight opponents, four home and four away games and four pots of nine.
- [ ] [47 · Tables and brackets](MASTER-BUILD-SPEC-2026-08.md#L1630-L1661)
  - [ ] [L1632-1638][r412] · D43.1 — For every competition check the current table and reconcile matches played with wins, draws, losses and points.
  - [ ] [L1639-1643][r413] · D43.1 / D43.5 — Keep goals scored, goals allowed, goal difference, form and qualification status consistent with the results.
  - [ ] [L1645-1646][r414] · D43.1 — Check that the goals column displays the recorded pair, for example 25-23, in the right order.
  - [ ] [L1648-1654][r418] · D43.3 / D43.5 / X032.6 — Show actual cup groups, league phases and brackets, with progress, future fixtures, path and eliminated sides.
  - [ ] [L1656-1656](MASTER-BUILD-SPEC-2026-08.md#L1656) · August requirement — Check that each competition page shows its own data. A domestic cup must never show the European table.
  - [ ] [L1658-1658][r423] · D43.5 / X032.6 — Keep undecided opponents out of confirmed fixtures. Check the display before either semi-final finishes and again after only one result.
- [ ] [48 · Soccer Career 2.0](MASTER-BUILD-SPEC-2026-08.md#L1662-L1678)
  - [ ] [L1664-1665](MASTER-BUILD-SPEC-2026-08.md#L1664-L1665) · August requirement — Connect off-field decisions to interactive matches and future career opportunities.
  - [ ] [L1667-1671][r88] · D09.1 / D14.1 — Start at a young age in an academy. Show modest initial ability and a range of potential outcomes.
  - [ ] [L1673-1675][r89] · D09.1 / D14.1 — Test rare high potential across many starts. Require development even for exceptional prospects.
- [ ] [49 · Player development](MASTER-BUILD-SPEC-2026-08.md#L1679-L1705)
  - [ ] [L1681-1685][r150] · D17.1 / D17.2 / X020.7 / D18.3 — Let training, drills, rest and recovery compete for the same time. Check fatigue and skill change for each choice.
  - [ ] [L1686-1686](MASTER-BUILD-SPEC-2026-08.md#L1686) · August requirement — Include nutrition as a player development choice and measure its effect over time.
  - [ ] [L1687-1689][r152] · D17.2 / D17.5 — Keep coaching, individual work and learning a position distinct. Show their separate effects on progress.
  - [ ] [L1690-1692](MASTER-BUILD-SPEC-2026-08.md#L1690-L1692) · August requirement — Offer tactical study and physical and mental development. Verify each improves the relevant abilities in play.
  - [ ] [L1694-1699][r120] · D14.1 / D14.2 / D14.3 / D14.4 — Compare development against age, potential, training quality, minutes and injuries, varying one at a time.
  - [ ] [L1700-1702][r126] · D14.2 — Show how consistency, player choices and lifestyle change the results of otherwise identical plans.
- [ ] [50 · Interactive training drills](MASTER-BUILD-SPEC-2026-08.md#L1706-L1751)
  - [ ] [L1708-1713][r153] · D17.2 — Test goalkeeper dives, catching, reactions, penalty saves and positioning as distinct skills.
  - [ ] [L1715-1719][r154] · D17.2 — Test tackle timing, interceptions, aerial duels and tracking a runner. Score the defensive action and its timing.
  - [ ] [L1721-1725][r155] · D17.2 — For midfielders, check target passing, vision, first touch and decisions under pressure.
  - [ ] [L1727-1730][r156] · D17.2 — For wingers, test dribbling, crossing and beating a defender one on one.
  - [ ] [L1732-1736][r157] · D17.2 — For strikers, test finishing, timing, volleys and headers. Check which skill receives the reward.
  - [ ] [L1738-1741][r158] · D17.2 — In free kicks, vary aim, curve and power independently and check the flight and result.
  - [ ] [L1743-1748][r159] · D17.2 — Check click, drag, hold, swipe and keyboard controls for the drills. Interrupt an attempt and verify the reward limit on return.
- [ ] [51 · Player life](MASTER-BUILD-SPEC-2026-08.md#L1752-L1774)
  - [ ] [L1754-1755][r612] · D65.1 / X093.2 / X094.3 — Track family visits and promises alongside training, travel and match dates.
  - [ ] [L1756-1757][r620] · D66.1 / D66.5 / D66.6 / X093.6 / X093.7 / X094.6 — Maintain friendships, shared plans and relationships through a move or a missed commitment. Preserve distinct outcomes for each person.
  - [ ] [L1758-1758][r629] · D68.2 / X094.1 / X096.2 / X096.3 — Housing decisions need a home that persists, has a cost and can move with the household.
  - [ ] [L1759-1760][r639] · D68.4 / X097.4 / X098.3 / X098.4 — Check transport availability, time spent in transit and its cost when destinations change.
  - [ ] [L1761-1761](MASTER-BUILD-SPEC-2026-08.md#L1761) · August requirement — Retain hobbies as recurring personal choices, including those that do not depend on access to a particular venue.
  - [ ] [L1762-1762][r614] · D65.3 / X095.5 — Include study time, qualifications and educational opportunities in a career.
  - [ ] [L1763-1764][r625] · D67.2 / X100.1 / X100.7 / X100.8 — Keep the consequences of fame and social media distinct. Record following and public reactions to posts.
  - [ ] [L1765-1766][r615] · D65.4 / D68.1 / X100.3 — Check that endorsements carry obligations and actual payments through to personal finances.
  - [ ] [L1767-1769][r618] · D65.5 / D65.6 — Consider effects on recovery, commitments and availability after accepting or turning down a lifestyle choice.
  - [ ] [L1771-1771](MASTER-BUILD-SPEC-2026-08.md#L1771) · August requirement — Handle risky events responsibly. Exclude glamorization of illicit drug use and instructions for dangerous conduct.
- [ ] [52 · Sponsorships / brand](MASTER-BUILD-SPEC-2026-08.md#L1775-L1791)
  - [ ] [L1777-1779][r616] · D65.4 — Distinguish boot and apparel deals. Check what each contract requires and whether scheduling the sponsor appearance meets those terms.
  - [ ] [L1780-1780][r631] · X100.1 / X100.3 — Let an athlete develop a personal brand independently of sponsored posts.
  - [ ] [L1781-1781][r632] · X100.3 — Social sponsorships must disclose which post, commitments and payment the player accepts.
  - [ ] [L1782-1782][r627] · D67.4 — Retain opportunities for local endorsements, including early in a career.
  - [ ] [L1784-1786][r628] · D67.6 / X100.7 / X100.8 — Compare the same public incident at low and high fame. Increased visibility should bring more opportunities and scrutiny.
  - [ ] [L1788-1788](MASTER-BUILD-SPEC-2026-08.md#L1788) · August requirement — Use original sponsor brands unless a particular real brand is licensed for this use.
- [ ] [53 · Media / headlines](MASTER-BUILD-SPEC-2026-08.md#L1792-L1816)
  - [ ] [L1794-1795][r441] · D45.3 / D45.6 — Trace every post-match reaction back to the match it covers.
  - [ ] [L1796-1796][r438] · D45.2 / D45.4 / D67.2 — Make transfer rumors distinguishable from agreed moves and correct a collapsed deal.
  - [ ] [L1797-1799][r449] · D45.5 / D45.6 / D67.6 — Give the manager, supporters and rivals distinct responses to what happened.
  - [ ] [L1800-1800][r169] · D45.3 / D18.2 — Tie injury news to a recorded injury and the current assessment.
  - [ ] [L1801-1802][r201] · D22.1 / D45.3 — Show award and form discussion grounded in the correct period, stats and performances.
  - [ ] [L1803-1803][r439] · D45.2 / D67.2 — Treat a contract rumor separately from both a confirmed agreement and a transfer rumor.
  - [ ] [L1805-1805][r442] · D45.3 — Require every underlying event and number in generated news to come from the simulation or recorded data.
  - [ ] [L1807-1813][r443] · D45.3 — In the two-goal example, verify both the brace and advancement before naming a semifinalist. Do not allow generated language to invent a result.
- [ ] [54 · Player relationships](MASTER-BUILD-SPEC-2026-08.md#L1817-L1844)
  - [ ] [L1819-1822][r137] · D19.1 / D19.6 / D66.2 / D66.3 / D66.4 / X019.8 — Separate the manager, coaches and individual teammates. A decision involving one person must not change every relationship.
  - [ ] [L1823-1825][r622] · D67.1 / D67.6 / X100.2 / X100.4 — Distinguish the board, supporters and media. Record different reactions when an answer matters to more than one group.
  - [ ] [L1827-1829](MASTER-BUILD-SPEC-2026-08.md#L1827-L1829) · August requirement — Let a player explicitly request a transfer or salary increase and receive an answer. A preference or a new offer alone does not satisfy either request.
  - [ ] [L1830-1831][r173] · D19.2 / D19.3 / D19.5 — A request for more minutes or a starting role should earn a clear response and have an observable effect on future selection.
  - [ ] [L1832-1832](MASTER-BUILD-SPEC-2026-08.md#L1832) · August requirement — Allow an explicit captaincy request. Preserve the appointment decision and its effect on the dressing room.
  - [ ] [L1833-1833][r166] · D17.5 — Separate a request for a new position from retraining. Test both the manager response and the ability to play the role.
  - [ ] [L1835-1838][r135] · D19.6 / X019.3 / X093.5 / X093.6 — Apply and persist consequences for morale, trust and loyalty. Check that reopening the same choice cannot apply them twice.
  - [ ] [L1839-1841][r136] · X019.4 / X019.8 / D66.2 / D66.5 — Test performance, dressing room and transfer effects after relationships change. Review actual match and market behavior as well as displayed values.
- [ ] [55 · Rivalry system](MASTER-BUILD-SPEC-2026-08.md#L1845-L1861)
  - [ ] [L1847-1850][r223] · D39.1 / D45.5 / X100.6 — Keep club, personal and media rivals distinct, including when the player switches teams.
  - [ ] [L1852-1856][r224] · D39.1 / D67.6 / X100.6 — Verify when rivalry influences the headlines, intensity of a match, player motivation and supporter response.
  - [ ] [L1857-1858][r205] · D22.2 / X100.6 — Retain rivalry at social events and check any effect on awards against the displayed voting explanation.
- [ ] [56 · International career](MASTER-BUILD-SPEC-2026-08.md#L1862-L1876)
  - [ ] [L1864-1865][r190] · D21.1 / X033.8 — Keep youth selections and age-group appearances separate from senior eligibility and caps.
  - [ ] [L1866][r192] · D21.3 / D21.5 — A senior call-up is distinct from a debut. Verify a substitute who never leaves the bench.
  - [ ] [L1867][r195] · D21.5 / X033.7 / X034.7 — Keep qualifying, squad selection, finals results and individual awards distinct. Check tied scorers against the recorded tournament.
  - [ ] [L1868][r191] · D21.2 / X033.3 — Make selection pressure visible before the final squad announcement and explain exclusions.
  - [ ] [L1869][r197] · D23.6 / X033.8 — Track national captaincy separately from a club appointment, including after an international retirement.
  - [ ] [L1870][r196] · X033.8 / D21.6 — Keep national goals and caps out of club totals and stop new caps during international retirement.
  - [ ] [L1872-1873][r280] · D03.2 — Offer a national team job in Club Manager only when international management is enabled.
- [ ] [57 · College Football Dynasty 2.0](MASTER-BUILD-SPEC-2026-08.md#L1877-L1909)
  - [ ] [L1879-1879](MASTER-BUILD-SPEC-2026-08.md#L1879) · August requirement — Run college football on a campus calendar with its own eligibility rules and institutions. Check that professional employment rules cannot leak into the college simulation.
  - [ ] [L1881-1882][r580] · D53.1 / D53.2 / D53.3 / D53.4 / D53.6 / X052.1 / X052.3 / X052.4 / X053.7 — Track regional recruiting, contact budgets, visits, promises and signing periods from initial interest through a possible change of commitment.
  - [ ] [L1883-1883](MASTER-BUILD-SPEC-2026-08.md#L1883) · August requirement — Keep name, image and likeness agreements distinct from scholarships. Check their terms, eligibility and the rules for the chosen season.
  - [ ] [L1884-1884][r585] · D54.4 / D54.5 / X053.8 — Follow transfers in both directions through the portal and release the original roster place only after a move is confirmed.
  - [ ] [L1885-1886][r583] · D54.1 / D54.2 / D54.3 / X051.1 / X051.2 / X051.7 — A student who misses an academic or appearance threshold needs a reason and a route back to eligibility. Check redshirt appearances separately.
  - [ ] [L1887-1887][r582] · D53.5 / X052.7 — Check the scholarship balance before and after a withdrawal. Release only the place held by that offer.
  - [ ] [L1888-1890][r588] · X053.3 / X053.4 / X053.5 / X053.6 — After realignment, rebuild conference dates, retain protected games and calculate schedule strength from actual opponents. Check the effect on playoff seeding.
  - [ ] [L1891-1892][r225] · D39.1 / X052.6 / X053.3 — Give individual schools their own traditions for rival fixtures and campus visits. Check the festivities and the next recruiting decision.
  - [ ] [L1893-1893](MASTER-BUILD-SPEC-2026-08.md#L1893) · August requirement — Keep donors distinct from the student section and the athletic department. Test the effect of losing donor support.
  - [ ] [L1894-1895][r450] · D45.6 — Track local and national coverage and distinguish TV appearances from other media attention.
  - [ ] [L1896-1897][r127] · X053.1 / X053.2 / D25.2 / D26.6 / D14.2 — A coaching change should affect staff roles, practice allocation and player development. Preserve the coaching tree when a coordinator leaves.
  - [ ] [L1899-1904][r226] · X053.3 / D39.1 — Check blackout and whiteout games, rivalry week and the student section. Compare home games with neutral fixtures for a measurable home advantage.
  - [ ] [L1906-1906](MASTER-BUILD-SPEC-2026-08.md#L1906) · August requirement — Label generated athletes as fictional. Never attribute their biographies or results to real students.
- [ ] [58 · Draft night presentation](MASTER-BUILD-SPEC-2026-08.md#L1910-L1935)
  - [ ] [L1912-1918][r207] · D54.6 / D44.2 — Check draft night in the NFL, NBA, MLB, NHL and WNBA and follow a college graduate into the same draft class.
  - [ ] [L1920-1923][r552] · D31.3 / D31.4 — Announce the selection, introduce the broadcast or commissioner and show the team identity. After a trade, show the franchise that owns the pick.
  - [ ] [L1924-1927][r374] · D29.4 / D30.1 / D30.3 — The prospect card must identify the selected athlete by image or avatar, position and scouting summary. Retain uncertainty from the actual scouting report.
  - [ ] [L1928-1930][r451] · D45.6 / D31.5 — Present analyst and supporter reactions before advancing to the next pick. Keep automated later rounds in the correct order.
  - [ ] [L1932-1932][r553] · D31.3 — Give the selection a deliberate pause. Verify that skipping an animation, reducing motion and resuming do not duplicate a pick.
- [ ] [59 · Front office engine, universal](MASTER-BUILD-SPEC-2026-08.md#L1936-L1956)
  - [ ] [L1938-1940][r401] · D38.1 / D37.2 / D37.5 — Maintain a common roster and salary ledger with competition-specific legality checks.
  - [ ] [L1941-1942][r549] · D32.1 / D32.5 / D33.2 / D30.6 / D31.1 — Share the trade and draft records so the same player or eligible future pick cannot be dealt twice.
  - [ ] [L1943-1944][r375] · D36.2 / D36.4 / D36.5 / D29.4 / D29.6 — Use scouting evidence and report dates when negotiating for an unsigned player. Verify an unsuccessful bid leaves the player available.
  - [ ] [L1945-1946][r293] · D25.4 / D27.1 / D28.6 — Keep coaching duties, owner expectations and executive appointments distinct.
  - [ ] [L1947-1948][r352] · D45.3 / D45.6 / D26.3 / D26.5 — Retain the source of a staff change and the resulting media reaction, staffing cost and vacancy.
  - [ ] [L1949-1951][r174] · D19.2 / D19.5 / D45.6 / D28.5 — Track player relationships, supporter sentiment and finances separately. Check each against an actual front office decision.
  - [ ] [L1953-1953](MASTER-BUILD-SPEC-2026-08.md#L1953) · August requirement — Configure roster, trade, contract and draft rules by sport and season. Disable rules that do not apply in that competition.
- [ ] [60 · NBA Front Office](MASTER-BUILD-SPEC-2026-08.md#L1957-L1976)
  - [ ] [L1959-1961][r404] · D37.5 / D50.1 / D50.2 / D50.3 / X039.1 / X039.4 — Reconcile NBA cap holds, exceptions, room and luxury tax after a change. Explain why tax cost and available cap space can differ.
  - [ ] [L1962-1962][r400] · D37.1 / D37.2 / D37.6 / D50.5 / X039.5 — Test guarantees, extensions and option decisions, including the rookie timeline.
  - [ ] [L1963-1963][r562] · D32.5 / D33.3 / D50.1 / D50.4 / X039.6 / X039.7 — Check salary matching, restrictions, pick protection and swaps for all participating teams before committing an NBA trade.
  - [ ] [L1964-1964][r398] · D36.4 / X039.1 / X039.2 / X039.3 / X039.4 — Test restricted free agency, competing offers, matching rights and the cap charge after the final decision.
  - [ ] [L1965-1966][r376] · D50.6 / X040.2 / D29.4 / D30.1 / D31.4 — Use the recorded lottery order and scouting work when selecting prospects. Track which team controls each selection.
  - [ ] [L1967-1968][r128] · D14.2 / D49.1 / D49.2 / D49.3 / X038.1 / X038.7 / X038.8 — Check development opportunities and rotation minutes, including staggered starters, overtime and reserve minutes in a blowout.
  - [ ] [L1969-1970](MASTER-BUILD-SPEC-2026-08.md#L1969-L1970) · August requirement — Apply the season’s play-in rules before seeding the NBA playoffs. Keep the two sets of results and qualification paths distinct.
  - [ ] [L1971-1971][r569] · D49.6 / X035.7 — Reconcile season and lineup statistics with the team schedule, including shot attempts and assisted makes.
  - [ ] [L1972-1973][r210] · D46.1 / D46.3 / D44.5 — Review awards and retirements before rollover. Keep player retirement and jersey retirement separate.
- [ ] [61 · NFL Front Office](MASTER-BUILD-SPEC-2026-08.md#L1977-L1995)
  - [ ] [L1979-1980][r574] · D51.3 / D51.4 / D51.5 / D51.6 / X048.2 / X048.4 — Reconcile NFL cap room, bonus allocations, restructures, rollover and dead money for each year.
  - [ ] [L1981][r551] · D31.1 / D31.2 / D31.4 / D31.6 / X049.4 — Track the NFL pick owner and combine record through draft trades, selection and later class reviews.
  - [ ] [L1982][r397] · D36.2 / D36.4 / D36.5 / X048.6 / X048.8 — Check tenders, unsigned player negotiations, rival bids and the applicable compensatory projection.
  - [ ] [L1983][r407] · D38.1 / D38.2 / D38.3 / D38.4 — Resolve an NFL waiver order, claimed player, contract and roster vacancy together.
  - [ ] [L1984][r578] · X048.5 — Verify franchise tag eligibility, deadline, one-club limit and payroll consequences under the selected rules.
  - [ ] [L1985][r573] · D51.1 / D51.2 / X047.1 / X047.2 / X047.3 / X047.4 / X047.5 / X047.6 / X047.7 / X047.8 — Follow the starter, backup, specialist and practice squad depth chart through an injury affecting several packages.
  - [ ] [L1986][r402] · D37.2 / D37.6 / X048.1 / X048.3 / X048.7 — Apply signing bonus, guarantees, vesting, cut timing and early renewal terms to a signed NFL deal.
  - [ ] [L1987-1988][r338] · X049.1 / X049.2 / X049.3 / D25.4 / D26.2 — Compare measurements and scouting evidence. Verify the coaching staff and scheme affect positional fit.
  - [ ] [L1989][r557] · D32.1 / D32.2 / D32.3 / D32.4 / D32.5 — Check a package against cap and roster legality on both sides. Protect locked NFL assets.
  - [ ] [L1990-1991](MASTER-BUILD-SPEC-2026-08.md#L1990-L1991) · August requirement — Advance the NFL playoff field to a single Super Bowl winner. Preserve seeding, results and championship credit.
  - [ ] [L1992][r129] · D14.2 / D14.3 / D14.4 — Check NFL development against usage, coaching, age and injury history.
- [ ] [62 · MLB Front Office](MASTER-BUILD-SPEC-2026-08.md#L1996-L2013)
  - [ ] [L1998-1999](MASTER-BUILD-SPEC-2026-08.md#L1998-L1999) · August requirement — Reconcile each MLB club’s 162 regular season games against opponents, standings, delayed games and the playoff boundary.
  - [ ] [L2000-2001][r591] · D55.1 / D55.2 / D55.3 / D55.4 / X057.1 / X057.2 / X057.3 / X057.5 — Track roster protection, waiver status, assignment, option use, call-ups and service time. Each player occupies one level.
  - [ ] [L2002-2003][r594] · D56.1 / D56.2 — Honor the pitching rotation, bullpen workload and recovery before making a reliever available.
  - [ ] [L2004-2005][r593] · D55.5 / X057.5 / X057.6 — Confirm service eligibility and tender timing. Feed the actual arbitration salary into MLB payroll.
  - [ ] [L2006-2007][r399] · D36.4 / D38.6 / X057.7 — Distinguish free signings from trades after the deadline. Check eligibility, competing bids and winter moves.
  - [ ] [L2008][r554] · X057.4 / D31.4 — Apply the MLB draft signing pool to each accepted contract. Leave unsigned picks out of the active roster.
  - [ ] [L2009][r408] · D38.4 / D38.5 / X057.3 — Track injured list placement, replacement call-up and reinstatement without duplicating players.
  - [ ] [L2010][r596] · X057.8 — Check postseason eligibility, series results and the championship against the selected MLB rules.
- [ ] [63 · NHL Front Office](MASTER-BUILD-SPEC-2026-08.md#L2014-L2030)
  - [ ] [L2016-2017][r605] · D58.4 / X062.7 — Enforce the NHL hard cap after salary retention, recalls, new signings and trades.
  - [ ] [L2018-2019][r598] · D57.1 / D57.2 / D57.3 / D57.5 / X059.1 / X059.4 / X059.5 / X059.8 — Check forward lines, defensive pairs, special teams, ice time and opponent matchups after a penalty.
  - [ ] [L2020][r599] · D57.4 / X061.7 / X061.8 — Reconcile goalie rotation, back-to-back rest, starts and shutout credit.
  - [ ] [L2021][r602] · D58.2 / D58.3 / X062.1 / X062.2 / X062.3 — Apply NHL entry terms, qualifying offers, arbitration and movement clauses with the right timing.
  - [ ] [L2022][r555] · X062.6 / X062.8 / D31.4 — Track selection ownership, unsigned draft rights and applicable expansion protection separately.
  - [ ] [L2023][r603] · D58.2 / D58.3 / D58.4 / D58.6 / X062.7 — Review deadline rentals, clause consent and retained salary before and after the NHL trade.
  - [ ] [L2024][r396] · D36.1 / D36.4 / X062.2 / X062.4 — Separate restricted and unrestricted offers, camp invitations and signed NHL contracts.
  - [ ] [L2025-2026][r606] · X059.2 / X059.7 — Check NHL playoff rounds, regular season overtime and shootouts against postseason overtime rules.
  - [ ] [L2027][r601] · D58.1 / D58.5 / X062.5 — Verify affiliate assignments, development and recall with waiver exposure and roster limits.
- [ ] [64 · WNBA expansion](MASTER-BUILD-SPEC-2026-08.md#L2031-L2051)
  - [ ] [L2033-2035](MASTER-BUILD-SPEC-2026-08.md#L2033-L2035) · August requirement — Include WNBA throughout the sport catalog and initial game families.
  - [ ] [L2036-2038](MASTER-BUILD-SPEC-2026-08.md#L2036-L2038) · August requirement — Build WNBA Grid, Connections and Higher or Lower.
  - [ ] [L2039-2042](MASTER-BUILD-SPEC-2026-08.md#L2039-L2042) · August requirement — Provide WNBA Career Path, Starting Five, Rarity and Conquest.
  - [ ] [L2043-2046](MASTER-BUILD-SPEC-2026-08.md#L2043-L2046) · August requirement — Cover WNBA Front Office, My Career, Draft and Fantasy Draft as distinct modes.
  - [ ] [L2048][r776] · D81.2 / D81.4 / X112.5 — Resolve season rules and team count from verified WNBA data. Check 44 and 50 game schedules against the relevant editions.
- [ ] [65 · Conquest engine 2.0](MASTER-BUILD-SPEC-2026-08.md#L2052-L2087)
  - [ ] [L2054-2059](MASTER-BUILD-SPEC-2026-08.md#L2054-L2059) · August requirement — Reuse the territory engine across individual leagues, countries, regions and top European clubs.
  - [ ] [L2060-2063](MASTER-BUILD-SPEC-2026-08.md#L2060-L2063) · August requirement — Preserve historical, fantasy, multiplayer and custom Conquest modes.
  - [ ] [L2065-2070](MASTER-BUILD-SPEC-2026-08.md#L2065-L2070) · August requirement — Include Conquest in England, Spain, Italy, Germany and France with league-specific teams.
  - [ ] [L2071-2072](MASTER-BUILD-SPEC-2026-08.md#L2071-L2072) · August requirement — Extend the European Top 100 to a world clubs map.
  - [ ] [L2074-2078](MASTER-BUILD-SPEC-2026-08.md#L2074-L2078) · August requirement — Make territories, team colors and icons legible on an uncluttered map.
  - [ ] [L2079-2082](MASTER-BUILD-SPEC-2026-08.md#L2079-L2082) · August requirement — Show results, ownership history, current ruler and turn or date.
  - [ ] [L2083-2084](MASTER-BUILD-SPEC-2026-08.md#L2083-L2084) · August requirement — Test map zoom and territory selection on phones.
- [ ] [66 · Conquest gameplay](MASTER-BUILD-SPEC-2026-08.md#L2088-L2108)
  - [ ] [L2090-2094](MASTER-BUILD-SPEC-2026-08.md#L2090-L2094) · August requirement — Pair teams, simulate or present the contest and transfer the losing territory on the map.
  - [ ] [L2095-2097](MASTER-BUILD-SPEC-2026-08.md#L2095-L2097) · August requirement — Retain each turn in history through the final surviving champion.
  - [ ] [L2099-2103](MASTER-BUILD-SPEC-2026-08.md#L2099-L2103) · August requirement — Keep strength, fatigue, injuries and home advantage as optional battle factors.
  - [ ] [L2104-2105](MASTER-BUILD-SPEC-2026-08.md#L2104-L2105) · August requirement — Support optional custom rules and drafted teams in Conquest.
- [ ] [67 · NBA / NFL / MLB / NHL Conquest](MASTER-BUILD-SPEC-2026-08.md#L2109-L2122)
  - [ ] [L2111-2114](MASTER-BUILD-SPEC-2026-08.md#L2111-L2114) · August requirement — Use one map engine with sport-specific territory rules, including a US map for the NFL.
  - [ ] [L2115-2117](MASTER-BUILD-SPEC-2026-08.md#L2115-L2117) · August requirement — Test US and North American coverage for basketball and baseball plus North America for hockey.
  - [ ] [L2118-2119](MASTER-BUILD-SPEC-2026-08.md#L2118-L2119) · August requirement — Keep the college map and separate country, European and world soccer maps.
- [ ] [68 · NBA Stat Line](MASTER-BUILD-SPEC-2026-08.md#L2123-L2160)
  - [ ] [L2125-2133](MASTER-BUILD-SPEC-2026-08.md#L2125-L2133) · August requirement — Keep both NBA Stat Line modes. Include points, rebounds, assists, steals and blocks in identification.
  - [ ] [L2134-2138](MASTER-BUILD-SPEC-2026-08.md#L2134-L2138) · August requirement — Include field goal, three-point and free throw percentages. Identify the player and exact season or game where possible.
  - [ ] [L2140-2145](MASTER-BUILD-SPEC-2026-08.md#L2140-L2145) · August requirement — Compare five selected player-seasons to one target profile using derived statistics.
  - [ ] [L2147-2152](MASTER-BUILD-SPEC-2026-08.md#L2147-L2152) · August requirement — Define sums, averages, weighted averages and normalized totals. Verify exact scores, weighted distance and percentage similarity.
  - [ ] [L2154-2157][r644] · D72.1 — Distinguish current, recent and all-time NBA Stat Line pools.
- [ ] [69 · Universal draft engine](MASTER-BUILD-SPEC-2026-08.md#L2161-L2187)
  - [ ] [L2163-2171][r571] · X040.1 / D76.1 / D72.1 — Retain fantasy, position, auction, snake, salary-cap, historical, current and custom drafts. Check each allowed combination.
  - [ ] [L2173][r778] · X112.2 — Keep the roster slots for each sport when selecting a format and validate the resulting team size.
  - [ ] [L2175-2184][r694] · X110.4 — Show roster, available players, current pick, empty slots, budget, team rating and bench without excessive scrolling.
- [ ] [70 · Sign the Player auction rework](MASTER-BUILD-SPEC-2026-08.md#L2188-L2207)
  - [ ] [L2190-2195](MASTER-BUILD-SPEC-2026-08.md#L2190-L2195) · August requirement — Draw a position, open with a strong player and show their listed value. Reveal only the current player in the lot.
  - [ ] [L2196-2199](MASTER-BUILD-SPEC-2026-08.md#L2196-L2199) · August requirement — One bidder can sign at the listed price. Multiple bidders compete. With no bids, lower the price until acceptance or expiry. Only accept bids for the current player.
  - [ ] [L2200-2204][r685] · D76.5 — Resolve each position, fill every squad, then simulate the teams. Check that passing on an early bid can pay off.
- [ ] [71 · Sports Bingo](MASTER-BUILD-SPEC-2026-08.md#L2208-L2235)
  - [ ] [L2210-2218][r652] · D73.1 / D73.3 / X106.4 — Check all eight Bingo conditions against a named data edition. Include ratings, age, nationality, league, awards, position, team and historical achievements.
  - [ ] [L2220-2221][r656] · D73.3 / X106.6 — Reveal players or packs and show which squares a player can fill. Enforce the board’s reuse policy.
  - [ ] [L2223-2229](MASTER-BUILD-SPEC-2026-08.md#L2223-L2229) · August requirement — Retain solo, pass-and-play, online, computer opponent, friend room and custom restrictions as distinct options.
  - [ ] [L2231-2232](MASTER-BUILD-SPEC-2026-08.md#L2231-L2232) · August requirement — Use virtual packs only. No cash is involved.
- [ ] [72 · Search and Discard](MASTER-BUILD-SPEC-2026-08.md#L2236-L2255)
  - [ ] [L2238-2241](MASTER-BUILD-SPEC-2026-08.md#L2238-L2241) · August requirement — Build an XI one player at a time with a keep or discard decision for every reveal.
  - [ ] [L2242-2245][r686] · D76.5 / D78.1 — Simulate the completed team against the computer, a friend and an online opponent.
  - [ ] [L2247-2252][r687] · X081.2 — Compare team strength, chemistry, tactical fit, score and match statistics.
- [ ] [73 · Player Stock Market](MASTER-BUILD-SPEC-2026-08.md#L2256-L2273)
  - [ ] [L2258-2262][r645] · D72.1 — Use period statistics from a chosen historic year and advance to the current era.
  - [ ] [L2263-2266](MASTER-BUILD-SPEC-2026-08.md#L2263-L2266) · August requirement — Fill one position per pick. Performance moves the player’s value. Keep unnecessary biography clues out of the default mode.
  - [ ] [L2268-2270](MASTER-BUILD-SPEC-2026-08.md#L2268-L2270) · August requirement — Keep answers hidden until the choice and use original presentation for the owner’s video concept.
- [ ] [74 · Rarity](MASTER-BUILD-SPEC-2026-08.md#L2274-L2293)
  - [ ] [L2276-2277][r674] · X107.8 — Explain before the guess that the aim is to choose the least popular valid answer.
  - [ ] [L2279-2284][r675] · X107.8 — Reveal three or five rare choices without identifying the single rarest response.
  - [ ] [L2286-2290][r742] · D77.1 — Issue a daily session token and record results on the server. A retry or reset must not disclose extra choices.
- [ ] [75 · World XI](MASTER-BUILD-SPEC-2026-08.md#L2294-L2313)
  - [ ] [L2296-2305][r688] · X081.5 — Check the position matrix on every formation. A right winger alone cannot cover either wing-back slot, right-back or left midfield.
  - [ ] [L2307-2310][r689] · X081.5 — Allow an exception for an exact, verified role in the appropriate mode. Test a centre-forward with and without evidence of playing right wing.
- [ ] [76 · Build Your XI](MASTER-BUILD-SPEC-2026-08.md#L2314-L2334)
  - [ ] [L2316-2320][r690] · X081.5 — Check current or historical positions, verified history, era and team membership for each pick.
  - [ ] [L2322-2328][r369] · X081.2 / D23.3 — Test role fit, chemistry and ratings against simulated team performance and a detailed result.
  - [ ] [L2330-2331][r691] · X081.5 — Refuse a goalkeeper at central midfield even if a broad search returns that player.
- [ ] [77 · Banker offer / player deal games](MASTER-BUILD-SPEC-2026-08.md#L2335-L2351)
  - [ ] [L2337-2344](MASTER-BUILD-SPEC-2026-08.md#L2337-L2344) · August requirement — Calculate banker offers from the actual squad rating distribution, positions, budget, rarity and unfilled needs.
  - [ ] [L2346-2348](MASTER-BUILD-SPEC-2026-08.md#L2346-L2348) · August requirement — A 78-rated offer for a squad of 90-rated starters should compare poorly unless the objective rewards that trade.
- [ ] [78 · Rebuild 2.0](MASTER-BUILD-SPEC-2026-08.md#L2352-L2381)
  - [ ] [L2354-2356](MASTER-BUILD-SPEC-2026-08.md#L2354-L2356) · August requirement — Replace unclear labels in Rebuild with familiar football management terms.
  - [ ] [L2358-2362][r348] · D26.1 / D26.2 — Use appropriate real managers or attributed fictional candidates. Compare the available pool and fit across clubs.
  - [ ] [L2364-2369](MASTER-BUILD-SPEC-2026-08.md#L2364-L2369) · August requirement — Keep all five board outcomes from good through catastrophic. Test the effect of each envelope.
  - [ ] [L2371-2378][r294] · D27.1 — Make club demands distinct. Include the Barcelona examples for youth, finances, stars, brand and revenue.
- [ ] [79 · Rebuild loop](MASTER-BUILD-SPEC-2026-08.md#L2382-L2412)
  - [ ] [L2384-2387][r697] · D80.1 — Open Rebuild with the XI, board envelope and finance envelope only.
  - [ ] [L2389-2395](MASTER-BUILD-SPEC-2026-08.md#L2389-L2395) · August requirement — Roll a position and choose to keep, sell or use a bench alternative. Offer several replacement options after a sale.
  - [ ] [L2396-2400][r300] · D27.2 / D27.4 — Repeat board and finance events, finish the team, simulate the season, grade the board goals and apply consequences.
  - [ ] [L2402-2405][r698] · D80.1 — If cash ends below zero, select a position and complete an emergency sale that covers the shortfall.
  - [ ] [L2407-2409](MASTER-BUILD-SPEC-2026-08.md#L2407-L2409) · August requirement — Leave exactly one safe penalty card. Show distinct costs or consequences on the other outcomes.
- [ ] [80 · Stadium Tycoon / Sports Empire](MASTER-BUILD-SPEC-2026-08.md#L2413-L2442)
  - [ ] [L2415-2429](MASTER-BUILD-SPEC-2026-08.md#L2415-L2429) · August requirement — Combine club and academy management in Sports Empire. Retain all twelve areas, including sponsors, scouting, quests, packs and world progression.
  - [ ] [L2431-2439](MASTER-BUILD-SPEC-2026-08.md#L2431-L2439) · August requirement — Progress from club to city, region, country and world. Clearly label any optional futuristic expansion as fictional.
- [ ] [81 · Sports Empire idle loop](MASTER-BUILD-SPEC-2026-08.md#L2443-L2469)
  - [ ] [L2445-2452](MASTER-BUILD-SPEC-2026-08.md#L2445-L2452) · August requirement — Keep separate balances for money, gems, XP, reputation, fans, cards and materials.
  - [ ] [L2454-2462][r730] · X082.2 / X082.6 / X082.8 — Combine scouting, training, upgrades, pack opening, matches, earned rewards, timers and world unlocks.
  - [ ] [L2464-2466](MASTER-BUILD-SPEC-2026-08.md#L2464-L2466) · August requirement — Allow mini-games to boost resources. Test progress over weeks of repeated play.
- [ ] [82 · Interactive sports arcade engine](MASTER-BUILD-SPEC-2026-08.md#L2470-L2495)
  - [ ] [L2472-2478][r501] · X011.3 — Support mouse, keyboard and touch in the shared arcade engine, plus optional controller prompts.
  - [ ] [L2479-2483](MASTER-BUILD-SPEC-2026-08.md#L2479-L2483) · August requirement — Integrate collision, physics, animation, camera and scoring. Verify each visible result against its recorded score.
  - [ ] [L2485-2492](MASTER-BUILD-SPEC-2026-08.md#L2485-L2492) · August requirement — Use shared arcade controls for soccer, basketball, football, baseball, hockey, tennis and golf.
- [ ] [83 · Soccer arcade flagship](MASTER-BUILD-SPEC-2026-08.md#L2496-L2527)
  - [ ] [L2498-2506](MASTER-BUILD-SPEC-2026-08.md#L2498-L2506) · August requirement — Test penalty aim, power and timing, free-kick curve around a wall and dribbling through defenders.
  - [ ] [L2508-2518](MASTER-BUILD-SPEC-2026-08.md#L2508-L2518) · August requirement — Choose and execute a scoring route, dive for a save, finish a cross and time a defensive tackle.
  - [ ] [L2520-2524](MASTER-BUILD-SPEC-2026-08.md#L2520-L2524) · August requirement — Read through balls as a sweeper keeper and pass to moving targets.
- [ ] [84 · Basketball arcade](MASTER-BUILD-SPEC-2026-08.md#L2528-L2539)
  - [ ] [L2530](MASTER-BUILD-SPEC-2026-08.md#L2530) · August requirement — Verify all 25 Buzzer Beater shots across five racks, two-point money balls, 30-point maximum, unranked replay, worked example and daily save preservation.
  - [ ] [L2531-2536](MASTER-BUILD-SPEC-2026-08.md#L2531-L2536) · August requirement — Keep free throws, a dribbling course, pick-and-roll choice, clutch shots, rotations and passing challenges.
- [ ] [85 · Football arcade](MASTER-BUILD-SPEC-2026-08.md#L2540-L2552)
  - [ ] [L2542-2545](MASTER-BUILD-SPEC-2026-08.md#L2542-L2545) · August requirement — Make quarterback reads, throw placement, route timing and receiver catches playable.
  - [ ] [L2546-2549][r577] · X045.5 — Cover field goals, punt aim, defensive coverage and choosing a running gap.
- [ ] [86 · Baseball arcade](MASTER-BUILD-SPEC-2026-08.md#L2553-L2564)
  - [ ] [L2555-2561](MASTER-BUILD-SPEC-2026-08.md#L2555-L2561) · August requirement — Include pitch recognition, batting, home run derby, fielding, steals, pitching and catching as arcade activities.
- [ ] [87 · Hockey arcade](MASTER-BUILD-SPEC-2026-08.md#L2565-L2575)
  - [ ] [L2567-2572](MASTER-BUILD-SPEC-2026-08.md#L2567-L2572) · August requirement — Keep breakaways, slapshots, goalie saves, passing, power plays and penalty kills in hockey arcade.
- [ ] [88 · Sports Party](MASTER-BUILD-SPEC-2026-08.md#L2576-L2597)
  - [ ] [L2578-2587](MASTER-BUILD-SPEC-2026-08.md#L2578-L2587) · August requirement — Keep all seven Sports Party events, including putting and tennis serves.
  - [ ] [L2589-2594](MASTER-BUILD-SPEC-2026-08.md#L2589-L2594) · August requirement — Verify solo, local and friend room play with original art, screens and controls.
- [ ] [89 · Tower defense, athlete heroes](MASTER-BUILD-SPEC-2026-08.md#L2598-L2625)
  - [ ] [L2600-2611](MASTER-BUILD-SPEC-2026-08.md#L2600-L2611) · August requirement — Use fictional athlete archetypes or licensed rights. Test water range, long range, ally boosts, striker damage, close combat and speed.
  - [ ] [L2613-2616](MASTER-BUILD-SPEC-2026-08.md#L2613-L2616) · August requirement — Start tower defense with at least 20 heroes, at least ten enemy types and ten maps.
  - [ ] [L2617-2622](MASTER-BUILD-SPEC-2026-08.md#L2617-L2622) · August requirement — Test upgrade trees, abilities, waves, bosses, difficulty settings and achievement awards.
- [ ] [90 · Multiplayer private rooms](MASTER-BUILD-SPEC-2026-08.md#L2626-L2652)
  - [ ] [L2628-2634][r810] · D82.1 / D82.3 / X091.1 / X091.2 / X091.3 — Configure public and private rooms with codes, hosts, participants, teams and rules.
  - [ ] [L2636-2641](MASTER-BUILD-SPEC-2026-08.md#L2636-L2641) · August requirement — Let hosts choose the sport, era, roster, salary rules and trade restrictions.
  - [ ] [L2642-2646](MASTER-BUILD-SPEC-2026-08.md#L2642-L2646) · August requirement — Cover host controls for speed, injuries, transfers, difficulty and player cap.
  - [ ] [L2648-2649][r814] · D82.2 / D82.4 / D82.5 — Support asynchronous play before adding live sessions.
- [ ] [91 · Cross-platform career pipeline](MASTER-BUILD-SPEC-2026-08.md#L2653-L2669)
  - [ ] [L2655-2660][r764] · D78.6 — Carry a fictional college football athlete into the NFL with identity, statistics and awards intact.
  - [ ] [L2662-2664][r765] · D78.6 — Preserve applicable college basketball paths into the NBA and WNBA and youth soccer into professional clubs.
  - [ ] [L2666][r766] · D78.6 — Restrict invented transitions to fictional user careers. Keep real player histories factual.
- [ ] [92 · Game deprecation policy](MASTER-BUILD-SPEC-2026-08.md#L2670-L2689)
  - [ ] [L2672-2676](MASTER-BUILD-SPEC-2026-08.md#L2672-L2676) · August requirement — Assess Overrated or Underrated and Tier List for a rebuild or a documented retirement.
  - [ ] [L2678-2683](MASTER-BUILD-SPEC-2026-08.md#L2678-L2683) · August requirement — Record deprecation status, replacement, redirect and any needed history before removal.
  - [ ] [L2685-2686](MASTER-BUILD-SPEC-2026-08.md#L2685-L2686) · August requirement — Retain the Billion Dollar Game only with improvements to pacing, scoring and value.
- [ ] [93 · Home / game design system](MASTER-BUILD-SPEC-2026-08.md#L2690-L2712)
  - [ ] [L2692-2698](MASTER-BUILD-SPEC-2026-08.md#L2692-L2698) · August requirement — Show how to begin and what to accomplish. Minimize waiting and show readable feedback, score and progress in every game.
  - [ ] [L2699-2702][r12] · X116.1 — Check restart, share, issue reporting and help on every applicable game route.
  - [ ] [L2704-2709](MASTER-BUILD-SPEC-2026-08.md#L2704-L2709) · August requirement — Remove unexplained mechanics, inconsistent controls, conflicting help systems and arbitrary layout changes across games.
- [ ] [94 · Performance](MASTER-BUILD-SPEC-2026-08.md#L2713-L2731)
  - [ ] [L2715-2719](MASTER-BUILD-SPEC-2026-08.md#L2715-L2719) · August requirement — Measure the first meaningful paint. Load engines on demand, keep unrelated games out of the initial home bundle and preload only likely next content.
  - [ ] [L2720-2724](MASTER-BUILD-SPEC-2026-08.md#L2720-L2724) · August requirement — Compress assets, cache stable data, use a CDN and batch API requests. Check that lists avoid a separate request for every item.
  - [ ] [L2726-2728][r534] · X118.1 / X118.6 — Target stable 60 fps where practical. Reduce visual effects gracefully on slower devices while preserving outcomes.
- [ ] [95 · Mobile](MASTER-BUILD-SPEC-2026-08.md#L2732-L2748)
  - [ ] [L2734-2738][r492] · D83.5 / D83.6 — Check text resizing and alternatives to dragging on portrait phones, useful landscape views, tablets and desktops.
  - [ ] [L2740-2744][r503] · X011.6 / X011.8 — Keep targets large enough to tap and label every control. Critical actions must work without a keyboard or hover.
  - [ ] [L2745][r517] · D07.1 / D07.6 — Keep row names and comparison controls available when tables scroll on narrow screens.
- [ ] [96 · Accessibility](MASTER-BUILD-SPEC-2026-08.md#L2749-L2766)
  - [ ] [L2751-2755][r499] · X011.1 / X011.8 — Test keyboard navigation, visible focus, actual buttons and the names announced by a screen reader.
  - [ ] [L2756-2757][r480] · D83.3 / X010.5 — Keep outcomes understandable without color or animation, including loading and answer feedback.
  - [ ] [L2758][r518] · D07.2 / D07.6 — Announce column headers, sort direction and selection in comparison tables.
  - [ ] [L2759][r504] · X011.8 — Check entry, backward and forward tabbing, Escape, the close button and focus after leaving each dialog.
  - [ ] [L2760-2761][r488] · D83.4 / X010.5 — Check readable contrast in both themes and equivalent text for important sound or video.
  - [ ] [L2763][r481] · D83.3 — When motion is reduced, leave the result, next action and all timing choices available.
- [ ] [97 · Animation system](MASTER-BUILD-SPEC-2026-08.md#L2767-L2788)
  - [ ] [L2769-2775](MASTER-BUILD-SPEC-2026-08.md#L2769-L2775) · August requirement — Use shared motion states for idle, hover, selection, success, failure and reveals.
  - [ ] [L2776-2781][r731] · X082.2 / X082.3 — Include celebrations, injuries, warnings, level changes, trophies and skippable pack reveals.
  - [ ] [L2783-2785](MASTER-BUILD-SPEC-2026-08.md#L2783-L2785) · August requirement — Use consistent visual cues and reserve motion for meaningful feedback.
- [ ] [98 · Card art system](MASTER-BUILD-SPEC-2026-08.md#L2789-L2817)
  - [ ] [L2791-2797][r724] · X080.2 — Retain distinct base, rare, epic, legendary, historical and special event templates.
  - [ ] [L2799-2806][r728] · X080.7 — Show player, position, rating, sport, season, team and card type when comparing editions.
  - [ ] [L2808-2812][r732] · X082.2 / X082.3 — Support earned pack opening, reveal, rarity glow and walkout presentation, including the option to skip.
  - [ ] [L2814](MASTER-BUILD-SPEC-2026-08.md#L2814) · August requirement — Use original card artwork and authorized branding. Avoid unlicensed official designs and logos.
- [ ] [99 · Sports Bingo + Draft + Cards shared data](MASTER-BUILD-SPEC-2026-08.md#L2818-L2833)
  - [ ] [L2820-2826][r725] · X080.2 / X080.7 — Link card editions to canonical player IDs, season, sport and team.
  - [ ] [L2827-2830](MASTER-BUILD-SPEC-2026-08.md#L2827-L2830) · August requirement — Store rating and rarity on the card. Reuse the player database across Bingo, Draft and Cards.
- [ ] [100 · News engine](MASTER-BUILD-SPEC-2026-08.md#L2834-L2856)
  - [ ] [L2836-2842][r444] · D45.3 — Keep each headline and story connected to event time, sentiment, importance and relevant entities.
  - [ ] [L2844-2848][r445] · D45.3 — Test stories from simulated action, transfers, injuries and broken records.
  - [ ] [L2849-2853][r446] · D45.3 / D45.4 — Include upsets, trophies and coaching changes. Verify facts against the actual events.
- [ ] [101 · Social layer](MASTER-BUILD-SPEC-2026-08.md#L2857-L2878)
  - [ ] [L2859-2864](MASTER-BUILD-SPEC-2026-08.md#L2859-L2864) · August requirement — Keep friends, follows, rivalries, direct challenges and weekly competitions as separate social features.
  - [ ] [L2865-2868][r437] · D82.1 / D45.1 — Preserve private leagues, seasonal rankings and both team and sport fandom.
  - [ ] [L2870-2875][r795] · X115.1 — Show recent scores, streak, strong sports, achievements and shared games within friend visibility settings.
- [ ] [102 · Share cards](MASTER-BUILD-SPEC-2026-08.md#L2879-L2899)
  - [ ] [L2881-2888][r669] · D75.6 — Produce visual results for each shareable game. Check brand, game, score, percentile and streak against the Stat Line example.
  - [ ] [L2890-2894](MASTER-BUILD-SPEC-2026-08.md#L2890-L2894) · August requirement — Test copy, native sharing, social links and messages.
  - [ ] [L2896][r796] · X115.1 — Exclude email and private details from the rendered card and its public payload.
- [ ] [103 · Daily game engine](MASTER-BUILD-SPEC-2026-08.md#L2900-L2919)
  - [ ] [L2902-2907][r743] · D77.1 — Serve one dated daily per game with the puzzle identity and seed determined by the server.
  - [ ] [L2908-2914][r744] · D77.1 / D77.5 — Enforce score and attempt limits across refreshes, local clock changes and repeated submissions.
  - [ ] [L2916][r752] · D77.2 / D77.3 — Keep unlimited practice separate where applicable.
- [ ] [104 · Global leaderboard](MASTER-BUILD-SPEC-2026-08.md#L2920-L2945)
  - [ ] [L2922-2927](MASTER-BUILD-SPEC-2026-08.md#L2922-L2927) · August requirement — Provide daily, weekly, monthly, season and all-time rankings.
  - [ ] [L2929-2933][r797] · X115.1 — Offer world, sport and friend filters. Limit regional views to safe and useful breakdowns.
  - [ ] [L2935-2940](MASTER-BUILD-SPEC-2026-08.md#L2935-L2940) · August requirement — Display avatar, safe username, rank, score and trend.
  - [ ] [L2942](MASTER-BUILD-SPEC-2026-08.md#L2942) · August requirement — Normalize contributions from long simulations so play time alone cannot dominate.
- [ ] [105 · Point system](MASTER-BUILD-SPEC-2026-08.md#L2946-L2978)
  - [ ] [L2948-2955](MASTER-BUILD-SPEC-2026-08.md#L2948-L2955) · August requirement — Apply game-specific scoring. Reward rarity in Grid and accuracy plus time in Connections.
  - [ ] [L2957-2961](MASTER-BUILD-SPEC-2026-08.md#L2957-L2961) · August requirement — Score Higher or Lower by streak and difficulty and Stat Line by target distance.
  - [ ] [L2963-2967](MASTER-BUILD-SPEC-2026-08.md#L2963-L2967) · August requirement — Grade Draft on roster quality and Front Office on capped season achievements.
  - [ ] [L2969-2975](MASTER-BUILD-SPEC-2026-08.md#L2969-L2975) · August requirement — Reward Career accomplishments and Arcade performance. Bound each game's global contribution.
- [ ] [106 · Sport-specific difficulty](MASTER-BUILD-SPEC-2026-08.md#L2979-L2993)
  - [ ] [L2981-2985][r470] · D77.3 / X001.5 — Consider the era, player popularity, unusual statistics and confidence in the data when estimating difficulty.
  - [ ] [L2986-2990][r471] · D77.3 / X001.5 / X108.8 — Account for the number of correct answers, uncertain positions and previous performance. Randomness alone cannot set difficulty.
- [ ] [107 · Quality control for puzzles](MASTER-BUILD-SPEC-2026-08.md#L2994-L3010)
  - [ ] [L2996-3000][r680] · D78.5 / X108.8 / X109.8 — Validate entities, rules and uniqueness before publication. For a question about a career record, another tied season cannot be a distractor.
  - [ ] [L3001-3004](MASTER-BUILD-SPEC-2026-08.md#L3001-L3004) · August requirement — Confirm difficulty and scoring, then require a successful quality review before publication.
  - [ ] [L3005][r13] · X116.1 / X116.3 — Track player reports after a puzzle appears, including disputes about its definition and data edition.
  - [ ] [L3007](MASTER-BUILD-SPEC-2026-08.md#L3007) · August requirement — Keep failed candidates out of the published pool.
- [ ] [108 · Who Am I / Rodri-type data bugs](MASTER-BUILD-SPEC-2026-08.md#L3011-L3024)
  - [ ] [L3013-3015][r678] · X108.5 — Reject age zero. Distinguish an explicitly recorded zero valuation from an unknown or missing amount.
  - [ ] [L3016-3021](MASTER-BUILD-SPEC-2026-08.md#L3016-L3021) · August requirement — Check the team, sport and position. Supply an image fallback and show missing information honestly when a record is invalid.
- [ ] [109 · Footle / Career Quiz / Higher-Lower / Connections pools](MASTER-BUILD-SPEC-2026-08.md#L3025-L3038)
  - [ ] [L3027-3031](MASTER-BUILD-SPEC-2026-08.md#L3027-L3031) · August requirement — Maintain a shared generator with current and historical editions for Footle, Career Quiz, Higher-Lower and Connections. Keep the edition visible.
  - [ ] [L3032-3035][r681] · D77.3 / X109.7 — Deduplicate new puzzles, track difficulty distribution, refresh each season and expand the available pool.
- [ ] [110 · Career Ladder](MASTER-BUILD-SPEC-2026-08.md#L3039-L3048)
  - [ ] [L3041](MASTER-BUILD-SPEC-2026-08.md#L3041) · August requirement — Display the appropriate country flag beside each club on Career Ladder.
  - [ ] [L3043-3045](MASTER-BUILD-SPEC-2026-08.md#L3043-L3045) · August requirement — Keep enough distinct Career Ladder players to limit short-term repeats.
- [ ] [111 · Missing XI](MASTER-BUILD-SPEC-2026-08.md#L3049-L3060)
  - [ ] [L3051-3055](MASTER-BUILD-SPEC-2026-08.md#L3051-L3055) · August requirement — In Missing XI show both team flags, appropriate club colors and verified positions. Keep player markers legible and separate.
  - [ ] [L3057](MASTER-BUILD-SPEC-2026-08.md#L3057) · August requirement — Expand Missing XI with additional validated lineups.
- [ ] [112 · Clue Auction / Alphabet Sprint / Bingo](MASTER-BUILD-SPEC-2026-08.md#L3061-L3077)
  - [ ] [L3063-3067][r653] · D73.1 / X107.2 — For Clue Auction, Alphabet Sprint and Bingo, expand content, define the rules, show examples and test answer validation.
  - [ ] [L3068-3070](MASTER-BUILD-SPEC-2026-08.md#L3068-L3070) · August requirement — Check difficulty, time limits and the scoring formula separately in all three games.
  - [ ] [L3072-3074][r666] · D74.3 / X107.2 / X107.6 — Tell players when Alphabet Sprint requires the full name. Accept spelling variants only under the selected normalization rules.
- [ ] [113 · Fantasy Draft UX](MASTER-BUILD-SPEC-2026-08.md#L3078-L3098)
  - [ ] [L3080-3082](MASTER-BUILD-SPEC-2026-08.md#L3080-L3082) · August requirement — Keep the draft roster visible alongside a compact player list without long page scrolling.
  - [ ] [L3083-3086][r519] · X005.1 / X005.2 / D07.2 — Verify general filters, position filters, player search and ordering work together during the draft.
  - [ ] [L3087-3088][r695] · X110.4 / X110.6 — Show remaining money and pick order as picks change hands.
  - [ ] [L3089](MASTER-BUILD-SPEC-2026-08.md#L3089) · August requirement — Confirm the selected player before locking in each pick.
  - [ ] [L3091-3095](MASTER-BUILD-SPEC-2026-08.md#L3091-L3095) · August requirement — Clearly identify lineup, full roster, starter and bench selections in each phase.
- [ ] [114 · World Cup / event-specific games](MASTER-BUILD-SPEC-2026-08.md#L3099-L3108)
  - [ ] [L3101-3105](MASTER-BUILD-SPEC-2026-08.md#L3101-L3105) · August requirement — Give current competitions priority in daily discovery and keep earlier tournaments in an archive where they have historical value.
- [ ] [115 · Sports ticker + game pages](MASTER-BUILD-SPEC-2026-08.md#L3109-L3121)
  - [ ] [L3111-3118](MASTER-BUILD-SPEC-2026-08.md#L3111-L3118) · August requirement — Connect a ticker event with its preview, live match center, completed result, statistics and relevant games.
- [ ] [116 · Football/soccer terminology](MASTER-BUILD-SPEC-2026-08.md#L3122-L3137)
  - [ ] [L3124-3132](MASTER-BUILD-SPEC-2026-08.md#L3124-L3132) · August requirement — Choose football or soccer for the market and page. Keep manager, coach, transfer, lineup, squad, fixture and matchday consistent.
  - [ ] [L3134](MASTER-BUILD-SPEC-2026-08.md#L3134) · August requirement — Check terminology across controls, headlines and help throughout a single game.
- [ ] [117 · Historical era architecture](MASTER-BUILD-SPEC-2026-08.md#L3138-L3154)
  - [ ] [L3140-3145][r265] · D03.1 / X113.7 — Verify that a saved era retains its data, rules, squads and league membership together.
  - [ ] [L3146-3149][r266] · D03.1 — Check historical competitions, available transfers, managers and ratings against the selected season.
  - [ ] [L3151][r267] · D03.1 — Load a 2005 save after refreshing the live 2026 database. Its squads, competitions and rules must stay in 2005.
- [ ] [118 · Real-time data vs simulation data](MASTER-BUILD-SPEC-2026-08.md#L3155-L3170)
  - [ ] [L3157-3167](MASTER-BUILD-SPEC-2026-08.md#L3157-L3167) · August requirement — Keep live events, the fictional simulated world and archived history distinct. Check the source shown for each fact.
- [ ] [119 · Legal / rights safeguards](MASTER-BUILD-SPEC-2026-08.md#L3171-L3190)
  - [ ] [L3173-3177][r522] · X004.6 — Record sources, permission or lawful basis for data and assets. Track risk reduction without promising legal immunity.
  - [ ] [L3178-3180](MASTER-BUILD-SPEC-2026-08.md#L3178-L3180) · August requirement — Check independence statements, league disclaimers and rights to each athlete likeness.
  - [ ] [L3181-3183](MASTER-BUILD-SPEC-2026-08.md#L3181-L3183) · August requirement — Review code, interface, branding and artwork for originality.
  - [ ] [L3184-3185](MASTER-BUILD-SPEC-2026-08.md#L3184-L3185) · August requirement — Review for defamatory claims and consult legal counsel about commercial expansion when appropriate.
  - [ ] [L3187][r787] · X113.1 — Distinguish generated athletes and fictional player personas from real people.
- [ ] [120 · Player likeness / avatar strategy](MASTER-BUILD-SPEC-2026-08.md#L3191-L3202)
  - [ ] [L3193-3197](MASTER-BUILD-SPEC-2026-08.md#L3193-L3197) · August requirement — Prefer stylized fictional avatars, licensed or public domain imagery and original interface design. Verify rights for each asset.
  - [ ] [L3199](MASTER-BUILD-SPEC-2026-08.md#L3199) · August requirement — Avoid implying an athlete endorses the site.
- [ ] [121 · AI usage policy](MASTER-BUILD-SPEC-2026-08.md#L3203-L3225)
  - [ ] [L3205-3209](MASTER-BUILD-SPEC-2026-08.md#L3205-L3209) · August requirement — Allow assisted code, draft copy, news based on verified facts and puzzle generation.
  - [ ] [L3210-3212](MASTER-BUILD-SPEC-2026-08.md#L3210-L3212) · August requirement — Allow assistance with quality checks, data conflicts and moderation.
  - [ ] [L3214-3222](MASTER-BUILD-SPEC-2026-08.md#L3214-L3222) · August requirement — Use deterministic sources for scores, player identities, official statistics, current teams, historical rules and match outcomes. Keep generated copy out of adjudication.
- [ ] [122 · Admin console](MASTER-BUILD-SPEC-2026-08.md#L3226-L3244)
  - [ ] [L3228-3229][r32] · X116.5 / X116.6 — Review all reports, including closed reports and linked duplicates, in the admin console.
  - [ ] [L3230-3231](MASTER-BUILD-SPEC-2026-08.md#L3230-L3231) · August requirement — Give authorized staff separate user and username review tools.
  - [ ] [L3232-3233](MASTER-BUILD-SPEC-2026-08.md#L3232-L3233) · August requirement — Inspect the game registry and puzzle pool in the admin console.
  - [ ] [L3234-3235](MASTER-BUILD-SPEC-2026-08.md#L3234-L3235) · August requirement — Review data errors and leaderboard anomalies. Retain the daily anomaly count in D142.
  - [ ] [L3236][r804] · X115.5 / X115.7 / X115.8 — Route flagged content to moderators and retain a decision and review path.
  - [ ] [L3237-3240](MASTER-BUILD-SPEC-2026-08.md#L3237-L3240) · August requirement — Show source, refresh and live ticker status, with drill-down into failed imports. See D144 for the import totals.
  - [ ] [L3241](MASTER-BUILD-SPEC-2026-08.md#L3241) · August requirement — Provide an owner analytics view. Retain all four breakdowns in D142 through D145.
- [ ] [123 · Report issue admin workflow](MASTER-BUILD-SPEC-2026-08.md#L3245-L3270)
  - [ ] [L3247-3254][r33] · X116.5 / X116.6 / X116.8 — Retain all seven statuses. Reopening is an event and must not replace any status.
  - [ ] [L3256-3260][r34] · X116.5 — Retain four priority levels and the unranked filter.
  - [ ] [L3262-3267][r35] · X116.5 — Keep score, leaderboard, save, security and total failure examples visible at triage.
- [ ] [124 · Testing strategy](MASTER-BUILD-SPEC-2026-08.md#L3271-L3293)
  - [ ] [L3273-3278](MASTER-BUILD-SPEC-2026-08.md#L3273-L3278) · August requirement — Cover the rules and calculations of every major system with unit tests. Exercise the database, API and game submission together.
  - [ ] [L3280-3284](MASTER-BUILD-SPEC-2026-08.md#L3280-L3284) · August requirement — Run complete player journeys and compare the rendered screens for visual regressions.
  - [ ] [L3286-3290](MASTER-BUILD-SPEC-2026-08.md#L3286-L3290) · August requirement — Validate sports records. Load test ticker updates and leaderboard queries.
- [ ] [125 · Core acceptance tests](MASTER-BUILD-SPEC-2026-08.md#L3294-L3333)
  - [ ] [L3296-3301][r722] · D77.6 / D79.6 — Reconcile the profile streak, badges, recent games, best scores and world rank against recorded play.
  - [ ] [L3303-3307](MASTER-BUILD-SPEC-2026-08.md#L3303-L3307) · August requirement — Check duplicate points, safe display names, ordering and the daily leaderboard reset.
  - [ ] [L3309-3313](MASTER-BUILD-SPEC-2026-08.md#L3309-L3313) · August requirement — Follow the same ticker event through upcoming, live updates and the final result. Check stale data.
  - [ ] [L3315-3320][r73] · X117.4 / D84.5 — Save, log out, sign in on another device and recover the entire same world without corruption.
  - [ ] [L3322-3325][r389] · D34.6 — In Club Manager complete a transfer and player contract, hire a staff member and dismiss one.
  - [ ] [L3326-3330][r301] · D27.2 / D43.1 / X032.2 — Verify the board objective, fan reaction, facility upgrade, competition table and historical rules in the resulting world.
- [ ] [126 · Performance acceptance](MASTER-BUILD-SPEC-2026-08.md#L3334-L3346)
  - [ ] [L3336-3339](MASTER-BUILD-SPEC-2026-08.md#L3336-L3339) · August requirement — Time critical pages, keep input responsive and load heavy engines only when needed.
  - [ ] [L3340-3343](MASTER-BUILD-SPEC-2026-08.md#L3340-L3343) · August requirement — Give immediate loading feedback and real progress through each unavoidable delay. Check for blank screens.
- [ ] [127 · Error handling](MASTER-BUILD-SPEC-2026-08.md#L3347-L3365)
  - [ ] [L3349-3351][r509] · X012.3 — Return a safe error reference. Keep stack traces and database messages private.
  - [ ] [L3352-3356](MASTER-BUILD-SPEC-2026-08.md#L3352-L3356) · August requirement — Provide useful fallback text when fields are absent or invalid. Check for invalid numbers, zero ages and missing players.
  - [ ] [L3358-3360][r506] · X012.1 / X012.2 — Only confirm saved progress when a valid copy is known to exist. Distinguish memory-only play from a successful save.
  - [ ] [L3362][r510] · X012.3 — Keep diagnostic logs private and let support match a reference to the corresponding failure.
- [ ] [128 · Save system](MASTER-BUILD-SPEC-2026-08.md#L3366-L3383)
  - [ ] [L3368-3371][r62] · D01.3 / X012.1 / D84.6 — Check manual and automatic saves separately. Show the last successful write per slot even when a newer write fails.
  - [ ] [L3372-3375][r74] · D84.5 / X117.1 / X117.4 — Check cloud and local copies independently. Preserve version information through recovery and migration.
  - [ ] [L3377-3380][r72] · X117.1 / X117.3 / D84.3 — Run versioned migrations on a copy. Leave the prior version available if conversion fails.
- [ ] [129 · Offline / connection resilience](MASTER-BUILD-SPEC-2026-08.md#L3384-L3397)
  - [ ] [L3386-3390][r511] · X012.8 / X012.7 — For short games, cache the puzzle, limit offline play to safe actions, queue results and reconcile conflicts on the server.
  - [ ] [L3392-3394][r515] · X012.8 — Surface live connection state and prevent double submission after reconnection.
- [ ] [130 · Security](MASTER-BUILD-SPEC-2026-08.md#L3398-L3419)
  - [ ] [L3400-3406](MASTER-BUILD-SPEC-2026-08.md#L3400-L3406) · August requirement — Protect identifiers, administrative routes, submissions, email, authentication and user saves from unauthorized access.
  - [ ] [L3408-3416](MASTER-BUILD-SPEC-2026-08.md#L3408-L3416) · August requirement — Check scores, usernames, leaderboard points, card ownership, balances and achievements on the server before accepting them.
- [ ] [131 · Anti-cheat](MASTER-BUILD-SPEC-2026-08.md#L3420-L3434)
  - [ ] [L3422-3428](MASTER-BUILD-SPEC-2026-08.md#L3422-L3428) · August requirement — Flag implausible time or score, repeated submissions, altered timestamps, client changes and extra attempts at a daily puzzle.
  - [ ] [L3430-3431][r807] · X115.7 — Route suspicious activity to review. No single signal can justify an automatic ban.
- [ ] [132 · Virtual economy](MASTER-BUILD-SPEC-2026-08.md#L3435-L3454)
  - [ ] [L3437-3441](MASTER-BUILD-SPEC-2026-08.md#L3437-L3441) · August requirement — Limit virtual currency uses to cosmetics, packs, upgrades and idle resources.
  - [ ] [L3443-3451](MASTER-BUILD-SPEC-2026-08.md#L3443-L3451) · August requirement — Track earning and spending of coins, gems, XP and reputation. Check long saves for unbounded inflation.
- [ ] [133 · No pay-to-win core leaderboard](MASTER-BUILD-SPEC-2026-08.md#L3455-L3470)
  - [ ] [L3457-3460](MASTER-BUILD-SPEC-2026-08.md#L3457-L3460) · August requirement — Verify payments cannot award leaderboard points, championships or correct answers directly.
  - [ ] [L3462-3467](MASTER-BUILD-SPEC-2026-08.md#L3462-L3467) · August requirement — Keep premium options for ad removal, cosmetics, enhanced statistics, extra saves and profile customization.
- [ ] [134 · Social challenges](MASTER-BUILD-SPEC-2026-08.md#L3471-L3486)
  - [ ] [L3473-3478][r793] · X114.2 — Target a game or puzzle, score or time and a particular friend.
  - [ ] [L3480-3483](MASTER-BUILD-SPEC-2026-08.md#L3480-L3483) · August requirement — Support asynchronous, timed and first-to-finish challenges.
- [ ] [135 · Private leagues](MASTER-BUILD-SPEC-2026-08.md#L3487-L3507)
  - [ ] [L3489-3495](MASTER-BUILD-SPEC-2026-08.md#L3489-L3495) · August requirement — Let the host set a league name, sport, season, teams, rules and manager count.
  - [ ] [L3497][r811] · D82.1 — Join a private league by invitation code.
  - [ ] [L3499-3504](MASTER-BUILD-SPEC-2026-08.md#L3499-L3504) · August requirement — Show each user manager alongside wins, losses, points and trophies in private standings.
- [ ] [136 · Seasonal platform](MASTER-BUILD-SPEC-2026-08.md#L3508-L3524)
  - [ ] [L3510-3514][r767] · X090.1 — Run named DoUKnowBall seasons with global and sport-specific rankings.
  - [ ] [L3515-3519](MASTER-BUILD-SPEC-2026-08.md#L3515-L3519) · August requirement — Include awards, special games, events, achievements and Hall of Fame entries in each season.
  - [ ] [L3521][r768] · X090.7 — Preserve past seasons and finishes after a restart.
- [ ] [137 · DoUKnowBall Hall of Fame](MASTER-BUILD-SPEC-2026-08.md#L3525-L3539)
  - [ ] [L3527-3531][r761] · D77.6 — Keep permanent site records for points, longest streak, wins and championships. A personal streak calendar alone does not establish the site record.
  - [ ] [L3532-3533][r713] · D79.2 — Judge the best dynasty and the best playing career separately. Keep the result and the achievements that earned it.
  - [ ] [L3534-3536](MASTER-BUILD-SPEC-2026-08.md#L3534-L3536) · August requirement — Retain records for rarest answers, most games played and most sports mastered. Count each across the appropriate games.
- [ ] [138 · Daily social event](MASTER-BUILD-SPEC-2026-08.md#L3540-L3553)
  - [ ] [L3542-3544][r461] · D02.5 / D77.1 — List today’s puzzles and show global participation. Keep dated rounds distinct from practice.
  - [ ] [L3545-3550][r708] · D80.6 — Calculate median, highest score and global percentile from the same eligible results. Show the actual share beaten on the result screen, including ties.
- [ ] [139 · Mixed sports modes](MASTER-BUILD-SPEC-2026-08.md#L3554-L3573)
  - [ ] [L3556-3558](MASTER-BUILD-SPEC-2026-08.md#L3556-L3558) · August requirement — Sports Survival draws a random sport for each round. A survival run spans multiple sports.
  - [ ] [L3560-3562](MASTER-BUILD-SPEC-2026-08.md#L3560-L3562) · August requirement — Sports Roulette spins for sport, game, era and difficulty in that order. Every combination must start a playable round.
  - [ ] [L3564-3566][r709] · D80.6 — Against the World offers a common challenge and reports the player’s global percentile.
  - [ ] [L3568-3570](MASTER-BUILD-SPEC-2026-08.md#L3568-L3570) · August requirement — Sports Battle Royale eliminates participants across rounds. Preserve the remaining field between rounds.
- [ ] [140 · New game idea: Deadline Day](MASTER-BUILD-SPEC-2026-08.md#L3574-L3586)
  - [ ] [L3576-3581][r384] · D34.1 / D34.6 / D35.1 / D37.6 — Keep Deadline Day as a standalone timed game. Allow sales, purchases, loans, extensions and negotiation within the window.
  - [ ] [L3583][r409] · D38.6 / X007.4 — Trigger events against the active clock. Recheck whether the deal can close when the market runs out of time.
- [ ] [141 · New game idea: Trade Machine](MASTER-BUILD-SPEC-2026-08.md#L3587-L3600)
  - [ ] [L3589-3593][r405] · D32.1 / D32.5 / D37.5 — In Trade Machine let the player propose a trade. Grade each side on cap legality and fit, including the assets each side sends.
  - [ ] [L3594-3595][r566] · D33.2 / D33.4 — Grade future draft value and risk separately. Recalculate both when picks or protections change.
  - [ ] [L3597](MASTER-BUILD-SPEC-2026-08.md#L3597) · August requirement — Derive every explanatory comment from the deterministic trade evaluation. The same proposal in the same world must keep its grades.
- [ ] [142 · New game idea: Draft Steal](MASTER-BUILD-SPEC-2026-08.md#L3601-L3608)
  - [ ] [L3603-3605][r377] · D29.4 / D30.1 — Draft Steal follows an overlooked prospect for five to ten years. Judge the actual career against the initial draft assessment.
- [ ] [143 · New game idea: Manager Hot Seat](MASTER-BUILD-SPEC-2026-08.md#L3609-L3619)
  - [ ] [L3611-3616][r309] · D27.4 — In Manager Hot Seat track board confidence, fan confidence and player morale separately. Check that a poor run can trigger dismissal.
- [ ] [144 · New game idea: Contract Chaos](MASTER-BUILD-SPEC-2026-08.md#L3620-L3631)
  - [ ] [L3622-3625][r183] · X023.1 / X023.2 / X023.4 / X023.5 — Contract Chaos compares competing offers on money, role and location. Retain all three even when one club offers the highest pay.
  - [ ] [L3626-3628](MASTER-BUILD-SPEC-2026-08.md#L3626-L3628) · August requirement — Compare trophy prospects, club stability and playing time as separate reasons to accept an offer.
- [ ] [145 · New game idea: Scout Combine](MASTER-BUILD-SPEC-2026-08.md#L3632-L3644)
  - [ ] [L3634-3641][r548] · D30.3 — In Scout Combine test fictional prospects, estimate current and potential ability as well as physical and technical skills, then reveal the actual ratings.
- [ ] [146 · New game idea: Franchise Rescue](MASTER-BUILD-SPEC-2026-08.md#L3645-L3652)
  - [ ] [L3647-3649][r700] · D80.3 — Franchise Rescue starts with the worst team. Keep a fixed deadline and test survival at, above and below the required wins.
- [ ] [147 · New game idea: Dynasty Killer](MASTER-BUILD-SPEC-2026-08.md#L3653-L3658)
  - [ ] [L3655](MASTER-BUILD-SPEC-2026-08.md#L3655) · August requirement — Dynasty Killer starts with a champion. Check whether the player can keep winning after the title roster turns over.
- [ ] [148 · New game idea: Sports Court](MASTER-BUILD-SPEC-2026-08.md#L3659-L3669)
  - [ ] [L3661-3664][r623] · D67.1 / D67.6 — Sports Court presents evidence from a fictional management crisis. Different responses affect reputation.
  - [ ] [L3666](MASTER-BUILD-SPEC-2026-08.md#L3666) · August requirement — Keep real people out of fictional allegations in Sports Court.
- [ ] [149 · New game idea: Owner Mode](MASTER-BUILD-SPEC-2026-08.md#L3670-L3681)
  - [ ] [L3672-3676][r321] · D28.2 / D28.3 / D28.5 / D28.6 — Owner Mode covers the club, its manager, facilities and finances. Review cash after appointments and construction.
  - [ ] [L3677-3678][r326] · D28.4 — Give the owner separate control of club philosophy and brand. Sponsorship is only one part of the brand.
- [ ] [150 · New game idea: Sports Media](MASTER-BUILD-SPEC-2026-08.md#L3682-L3688)
  - [ ] [L3684-3685](MASTER-BUILD-SPEC-2026-08.md#L3684-L3685) · August requirement — In Sports Media choose predictions, headlines and ratings. Compare them with what happens in the simulated world.
- [ ] [151 · New game idea: Career Rescue](MASTER-BUILD-SPEC-2026-08.md#L3689-L3694)
  - [ ] [L3691](MASTER-BUILD-SPEC-2026-08.md#L3691) · August requirement — Career Rescue starts with a fictional athlete in decline. Give the player a chance to recover.
- [ ] [152 · Game discovery / recommendation engine](MASTER-BUILD-SPEC-2026-08.md#L3695-L3714)
  - [ ] [L3697-3702][r467] · X001.4 — When preferences and activity are available, use favorite sports, games played, success by difficulty, completions and session length to rank suggestions.
  - [ ] [L3704-3711][r462] · D02.6 / X002.4 — Include similar, new, deeper, easier and competitive options. Verify that the list also offers games the player has never tried.
- [ ] [153 · Homepage personalization](MASTER-BUILD-SPEC-2026-08.md#L3715-L3729)
  - [ ] [L3717-3718][r50] · D77.1 / D01.1 — For guests, show popular, daily and live choices. Retain direct access to any local careers.
  - [ ] [L3720-3726][r51] · D01.1 / X001.4 / D77.6 / X003.6 — For signed-in players check Continue, favorite sports, friends, streak, recommendations and saved careers independently.
- [ ] [154 · Data refresh pipeline](MASTER-BUILD-SPEC-2026-08.md#L3730-L3748)
  - [ ] [L3732-3737](MASTER-BUILD-SPEC-2026-08.md#L3732-L3737) · August requirement — Refresh schedules, rosters, standings, player status and historic records independently for every sport.
  - [ ] [L3739-3745](MASTER-BUILD-SPEC-2026-08.md#L3739-L3745) · August requirement — Record items fetched, changed, rejected and verified. Keep evidence of prior values and their replacement on refresh.
- [ ] [155 · Historical football database](MASTER-BUILD-SPEC-2026-08.md#L3749-L3766)
  - [ ] [L3751-3757][r464] · D05.6 / X113.7 — For each football season, cross-check clubs, leagues, competitions, managers, rosters and player histories.
  - [ ] [L3758-3763][r268] · D03.1 / D43.5 — Check competition format, qualification, transfers and ratings against that season. Reject contradictory historical entries.
- [ ] [156 · Current sports database](MASTER-BUILD-SPEC-2026-08.md#L3767-L3779)
  - [ ] [L3769-3773](MASTER-BUILD-SPEC-2026-08.md#L3769-L3773) · August requirement — Verify the current schedule, roster, table and player statistics against the same competition and season.
  - [ ] [L3774-3776](MASTER-BUILD-SPEC-2026-08.md#L3774-L3776) · August requirement — Keep transaction dates and competition context. Display real injury updates only for supported sources.
- [ ] [157 · Scheduling](MASTER-BUILD-SPEC-2026-08.md#L3780-L3792)
  - [ ] [L3782-3784][r745] · D77.1 — Use the server clock to assign the Daily round. A change of browser time zone must not grant a second scored attempt.
  - [ ] [L3786-3789][r754] · D77.5 — Publish the reset time, time zone and grace period. Check a round that starts before the boundary and ends after it.
- [ ] [158 · Observability](MASTER-BUILD-SPEC-2026-08.md#L3793-L3812)
  - [ ] [L3795-3800](MASTER-BUILD-SPEC-2026-08.md#L3795-L3800) · August requirement — Monitor page and API errors, import failures, game crashes and failed saves. Distinguish frequency from the number of reports.
  - [ ] [L3801-3804](MASTER-BUILD-SPEC-2026-08.md#L3801-L3804) · August requirement — Monitor stale ticker data, slow pages, unusual scores and report volume.
  - [ ] [L3806-3809](MASTER-BUILD-SPEC-2026-08.md#L3806-L3809) · August requirement — Test alerts for critical incidents, a widespread game outage and a data mismatch separately.
- [ ] [159 · Release process](MASTER-BUILD-SPEC-2026-08.md#L3813-L3832)
  - [ ] [L3815-3821][r40] · X116.7 / D83.3 / D83.4 / D83.5 / D83.6 — For each major game, review the design, data and implementation, then record internal, mobile and accessibility checks.
  - [ ] [L3822-3829](MASTER-BUILD-SPEC-2026-08.md#L3822-L3829) · August requirement — Check search visibility, analytics and performance before release. Monitor after release and record follow-up changes. Keep experimental status visible for unfinished work.
- [ ] [160 · Product priority matrix](MASTER-BUILD-SPEC-2026-08.md#L3833-L3879)
  - [ ] [L3835-3838](MASTER-BUILD-SPEC-2026-08.md#L3835-L3838) · August requirement — Track immediate correctness problems with data, profiles, accounts and leaderboards.
  - [ ] [L3839-3843][r14] · X116.1 / X116.2 / X116.3 / X012.1 / X012.2 — Give immediate priority to ticker, footer duplication, reporting, global help and save integrity.
  - [ ] [L3844-3847](MASTER-BUILD-SPEC-2026-08.md#L3844-L3847) · August requirement — Treat broken standings, competitions, positions, team or league mappings and performance bottlenecks as immediate issues.
  - [ ] [L3849-3855][r512] · X012.7 / X012.8 — Keep both soccer flagships, competitions, the match centre, a reusable manager engine and cloud saves in the first depth milestone.
  - [ ] [L3857-3863](MASTER-BUILD-SPEC-2026-08.md#L3857-L3863) · August requirement — Retain the next expansion stage for Conquest, a shared draft system, Sports Bingo, cards, arcade games and the WNBA.
  - [ ] [L3865-3870][r702] · D82.1 / D80.5 / X091.1 — Retain friends, shared challenges, private rooms, leagues and tournaments in the social stage.
  - [ ] [L3872-3876](MASTER-BUILD-SPEC-2026-08.md#L3872-L3876) · August requirement — Keep tower defense, Sports Party, Sports Empire and futuristic worlds as experimental work.
- [ ] [161 · 90-day build target](MASTER-BUILD-SPEC-2026-08.md#L3880-L3906)
  - [ ] [L3882-3883](MASTER-BUILD-SPEC-2026-08.md#L3882-L3883) · August requirement — Retain a repository and data audit as the first two weeks of the original sequence.
  - [ ] [L3885-3892][r15] · X116.1 / X116.3 — The second stage covers profile, leaderboard, ticker, footer, reporting and help fixes in weeks two to four.
  - [ ] [L3894-3898](MASTER-BUILD-SPEC-2026-08.md#L3894-L3898) · August requirement — Retain central data checks for weeks three to six and the Club Manager infrastructure review for weeks five to ten.
  - [ ] [L3900-3903][r513] · X012.7 — Start cloud save, competition and match centre foundations in weeks seven to twelve. Limit simultaneous major games.
- [ ] [162 · 6-Month Target](MASTER-BUILD-SPEC-2026-08.md#L3907-L3920)
  - [ ] [L3909-3914](MASTER-BUILD-SPEC-2026-08.md#L3909-L3914) · August requirement — Keep the six-month targets for the soccer games, WNBA, Conquest and universal draft.
  - [ ] [L3915-3917][r703] · D79.6 / D80.5 — Include shareable cards, achievements and social challenges in the same target.
- [ ] [163 · 12-Month Target](MASTER-BUILD-SPEC-2026-08.md#L3921-L3934)
  - [ ] [L3923-3928][r812] · D82.1 — Retain the annual targets for a unified profile, deep careers, multiplayer leagues, an arcade system and Sports Empire.
  - [ ] [L3929-3931](MASTER-BUILD-SPEC-2026-08.md#L3929-L3931) · August requirement — Retain the tower defense prototype and large seasonal contests. Check player demand before investing in further native or PWA polish.
- [ ] [164 · Greatest Website Ever Quality Bar](MASTER-BUILD-SPEC-2026-08.md#L3935-L3955)
  - [ ] [L3937-3940](MASTER-BUILD-SPEC-2026-08.md#L3937-L3940) · August requirement — Require working outcomes beyond compilation, a page load and visible controls.
  - [ ] [L3942-3948](MASTER-BUILD-SPEC-2026-08.md#L3942-L3948) · August requirement — Check enjoyment, clarity, correctness, responsiveness, accessibility and speed with representative players and devices.
  - [ ] [L3949-3952](MASTER-BUILD-SPEC-2026-08.md#L3949-L3952) · August requirement — Require testing, measurement, integration with the platform and regression checks before completion.
- [ ] [165 · Definition of Done, Game](MASTER-BUILD-SPEC-2026-08.md#L3956-L3978)
  - [ ] [L3958-3963](MASTER-BUILD-SPEC-2026-08.md#L3958-L3963) · August requirement — Require a clear objective, accurate rules, reliable controls, validated data and deterministic scoring before closing any game.
  - [ ] [L3964-3966](MASTER-BUILD-SPEC-2026-08.md#L3964-L3966) · August requirement — Verify the stored result, profile update and leaderboard contribution together.
  - [ ] [L3967-3972][r16] · X116.1 / X011.1 — Exercise the mobile and accessible flows, help, report, appropriate sharing, loading and error handling.
  - [ ] [L3973-3975](MASTER-BUILD-SPEC-2026-08.md#L3973-L3975) · August requirement — Require QA results and analytics evidence. Check search setup on indexable games.
- [ ] [166 · Definition of Done, Simulation](MASTER-BUILD-SPEC-2026-08.md#L3979-L3997)
  - [ ] [L3981-3986][r75] · D84.6 / D43.1 — For simulations verify versioned saves, reload, season advancement, schedules and standings.
  - [ ] [L3987-3992][r302] · D34.6 / D27.2 — Check contracts, transfers, injuries, factual news, impacts on board, fans and players and reconciled finances.
  - [ ] [L3993-3994][r429] · X032.2 — Run the correct historical rules and reject impossible simulation states.
- [ ] [167 · Definition of Done, Interactive Game](MASTER-BUILD-SPEC-2026-08.md#L3998-L4017)
  - [ ] [L4000-4006][r500] · X011.1 — Test keyboard, touch, mouse, character movement, collision and animation for interactive games.
  - [ ] [L4007-4011](MASTER-BUILD-SPEC-2026-08.md#L4007-L4011) · August requirement — Verify scoring, failure recovery, retry and difficulty. Measure frame rate and input latency.
  - [ ] [L4012-4014][r478] · D83.2 / D83.3 — Test pause, reduced motion and optional sound with a working mute control.
- [ ] [168 · Regression Test List](MASTER-BUILD-SPEC-2026-08.md#L4018-L4038)
  - [ ] [L4020-4027][r746] · D77.1 — Before major releases retest home, ticker, login, logout, profile, leaderboard and a daily game.
  - [ ] [L4028-4030](MASTER-BUILD-SPEC-2026-08.md#L4028-L4030) · August requirement — Include Club Manager, Soccer Career and a representative game from every engine in the release checks.
  - [ ] [L4031-4035][r76] · D84.6 — Repeat mobile play, ad placement, footer, metadata, save and reload checks before release.
- [ ] [169 · Product Philosophy](MASTER-BUILD-SPEC-2026-08.md#L4039-L4058)
  - [ ] [L4041-4048](MASTER-BUILD-SPEC-2026-08.md#L4041-L4048) · August requirement — Check whether each sport combines fast, playful competition with detailed information, surprise and optional depth.
  - [ ] [L4050-4055](MASTER-BUILD-SPEC-2026-08.md#L4050-L4055) · August requirement — Check for excessive spreadsheets, gambling cues, shallow content, crowded directories and slow statistics.
- [ ] [170 · Competitor Inspiration Rule](MASTER-BUILD-SPEC-2026-08.md#L4059-L4081)
  - [ ] [L4061-4066](MASTER-BUILD-SPEC-2026-08.md#L4061-L4066) · August requirement — Preserve original reference list for management depth, franchise structure, careers, media, social features and live information.
  - [ ] [L4067-4071](MASTER-BUILD-SPEC-2026-08.md#L4067-L4071) · August requirement — Retain swipe input, quiz variety, daily social puzzles, easy browser controls and idle improvements as interaction references.
  - [ ] [L4073-4078](MASTER-BUILD-SPEC-2026-08.md#L4073-L4078) · August requirement — Review originality of code, art, interface, writing and mechanics.
- [ ] [171 · External-Fact Verification Rule](MASTER-BUILD-SPEC-2026-08.md#L4082-L4096)
  - [ ] [L4084-4087][r523] · X004.6 / X113.7 — Verify rules, fixtures, membership, expansion, formats and player status against authoritative sources. Date and preserve each edition.
  - [ ] [L4089-4091][r783] · X112.6 / X112.7 — Verify the source examples of a 36-team Champions League phase with eight opponents and four pots of nine against the former 32-team group format. Test by year.
  - [ ] [L4093][r781] · X112.5 — Check the cited 2027 WNBA 50-game schedule against the official season before enabling the configuration.
- [ ] [172 · Google / Ads / Search Rule of Thumb](MASTER-BUILD-SPEC-2026-08.md#L4097-L4112)
  - [ ] [L4099-4103](MASTER-BUILD-SPEC-2026-08.md#L4099-L4103) · August requirement — Recheck current search spam and game advertisement guidance. Assess usefulness, accidental clicks and navigation safety.
  - [ ] [L4105-4109](MASTER-BUILD-SPEC-2026-08.md#L4105-L4109) · August requirement — Prohibit low-value bulk pages, ads beside repeated controls, misleading navigation and incentives that degrade play.
- [ ] [173 · The Meta-Game](MASTER-BUILD-SPEC-2026-08.md#L4113-L4138)
  - [ ] [L4115-4124][r762] · D77.6 — Unify platform and sport IQ, XP, level and streak on the user profile.
  - [ ] [L4125-4135][r714] · D79.2 / D79.6 — Connect achievements, trophies, rankings, careers, dynasties, territory, cards, friends and records to the same returning player.
- [ ] [174 · The Sports Life Loop](MASTER-BUILD-SPEC-2026-08.md#L4139-L4160)
  - [ ] [L4141-4148][r704] · D80.5 — Test discovery through search or sharing, a quick game, scoring, profile, leaderboard and challenge.
  - [ ] [L4149-4157][r52] · D01.1 / D75.6 — Follow deeper play through account setup, saving, achievements, return play, a long career, sharing and reinviting a friend.
- [ ] [175 · The Biggest Product Opportunity](MASTER-BUILD-SPEC-2026-08.md#L4161-L4181)
  - [ ] [L4163-4170](MASTER-BUILD-SPEC-2026-08.md#L4163-L4170) · August requirement — Measure retained players, daily activity, session length and games played per person alongside catalogue size.
  - [ ] [L4171-4178](MASTER-BUILD-SPEC-2026-08.md#L4171-L4178) · August requirement — Measure resumed saves, challenge participation, sharing, registration and fourth-week retention. Identify a reason to return tomorrow.
- [ ] [176 · Game Portfolio Strategy](MASTER-BUILD-SPEC-2026-08.md#L4182-L4205)
  - [ ] [L4184-4196](MASTER-BUILD-SPEC-2026-08.md#L4184-L4196) · August requirement — Preserve S-tier flagship promotion, A-tier growth and retention, B-tier variety and discovery and inexpensive experiments.
  - [ ] [L4198-4202](MASTER-BUILD-SPEC-2026-08.md#L4198-L4202) · August requirement — Review each game quarterly for promotion, maintenance, rework or retirement.
- [ ] [177 · Final Vision](MASTER-BUILD-SPEC-2026-08.md#L4206-L4223)
  - [ ] [L4208-4214](MASTER-BUILD-SPEC-2026-08.md#L4208-L4214) · August requirement — Connect daily puzzles, arcade play, social interaction, player careers and franchise management.
  - [ ] [L4215-4220](MASTER-BUILD-SPEC-2026-08.md#L4215-L4220) · August requirement — Include fantasy drafts, collecting cards, territory games and live scores. Test entry in a minute and sustained sessions over hours.
- [ ] [178 · Final Instruction to Claude Code](MASTER-BUILD-SPEC-2026-08.md#L4224-L4260)
  - [ ] [L4226-4235](MASTER-BUILD-SPEC-2026-08.md#L4226-L4235) · August requirement — Retain staged repository discovery, dependency mapping, reuse, planning, critical repairs and shared engines as engineering criteria.
  - [ ] [L4236-4240][r53] · D01.1 / D82.1 — Validate the manager systems before reuse. Check shared stability for interactive games and identity and saves for multiplayer.
  - [ ] [L4242-4247](MASTER-BUILD-SPEC-2026-08.md#L4242-L4247) · August requirement — Keep decisions documented, maintainable, configurable and based on verified data. Derive settings safely when possible.
  - [ ] [L4249-4257](MASTER-BUILD-SPEC-2026-08.md#L4249-L4257) · August requirement — Require usable features, working actions and visible error handling. Review quality independently of code volume.
- [ ] [A · Owner's Priority Phrases Translated](MASTER-BUILD-SPEC-2026-08.md#L4261-L4294)
  - [ ] [L4263-4270][r544] · D04.4 — Tie animation and control feedback to events, use original configurable management rules and prioritize reusable player value.
  - [ ] [L4272-4279](MASTER-BUILD-SPEC-2026-08.md#L4272-L4279) · August requirement — Audit valuable routes for discovery, rendering, canonical tags, sitemap, metadata and substance. Validate central data and every production action.
  - [ ] [L4281-4291](MASTER-BUILD-SPEC-2026-08.md#L4281-L4291) · August requirement — Automate verified puzzles, model realistic consequences, animate meaningful changes and use original interactions and layouts.
- [ ] [B · Master Checklist](MASTER-BUILD-SPEC-2026-08.md#L4295-L4421)
  - [ ] [L4297-4303][r17] · X116.1 — Check the shared shell, single footer, help, reports, analytics and ad integration.
  - [ ] [L4304-4307][r54] · D01.1 / D79.6 — Cover the same profile, saves, leaderboards and achievements across games.
  - [ ] [L4309-4318][r524] · X004.6 / X113.3 / X113.7 — Check canonical players, clubs, leagues, seasons and competitions, validation, current and historical snapshots and provenance.
  - [ ] [L4320-4325][r55] · D01.1 / D02.4 / D77.1 — Check home clarity, resume, today’s games, live ticker and favorite teams.
  - [ ] [L4326-4329][r18] · D75.6 / X116.1 — Verify profile, sharing, help and report access.
  - [ ] [L4331-4338][r295] · D27.1 / D28.5 / D34.6 — Review manager creation, staff, board, supporters, finance, transfers and contracts in Club Manager.
  - [ ] [L4339-4347][r323] · X029.4 / D23.3 / D43.1 / D28.3 / D45.6 — Retain scouting, academy, tactics, matches, competition eras, facilities, manager XP and news in the manager checklist.
  - [ ] [L4349-4355][r160] · D17.2 / D20.3 — Check academy entry, development, training drills, matches, contracts and moves in Soccer Career.
  - [ ] [L4356-4363][r193] · D66.6 / D67.1 / D67.4 / D21.3 / D22.4 — Include life, fame, media, relationships, sponsors, injuries, international selection and legacy in the career checklist.
  - [ ] [L4365-4374](MASTER-BUILD-SPEC-2026-08.md#L4365-L4374) · August requirement — Track NBA, NFL, MLB, NHL, WNBA, college football and basketball, soccer and future sports separately.
  - [ ] [L4376-4385][r657] · D76.1 / D73.3 / X091.1 — Preserve engines for territory, drafts, cards, bingo, interactive arcade, Sports Party, Sports Empire, tower defense and multiplayer.
  - [ ] [L4387-4395][r26] · X115.1 / X115.5 / X116.2 — Check moderation, filtered names, reporting, privacy, ad safety, rights and fictional sponsors. Exclude real-money betting.
  - [ ] [L4397-4405](MASTER-BUILD-SPEC-2026-08.md#L4397-L4405) · August requirement — Check sitemap, canonical URLs, metadata, internal links, indexing directives, page quality and render speed. Reject redundant bulk content.
  - [ ] [L4407-4413][r482] · D83.3 / D83.4 — Include unit, integration, full journey, visual, mobile and accessibility coverage.
  - [ ] [L4414-4418][r81] · X117.1 — Verify source data, migration, leaderboards, ticker and ads.
- [ ] [C · Sources / Current-Fact References](MASTER-BUILD-SPEC-2026-08.md#L4422-L4451)
  - [ ] [L4424-4430](MASTER-BUILD-SPEC-2026-08.md#L4424-L4430) · August requirement — Keep the Club Manager and What’s New source links for comparison with published behavior.
  - [ ] [L4432-4439][r782] · X112.5 / X112.7 — Preserve both UEFA format references and the WNBA schedule reference. Recheck each edition before use.
  - [ ] [L4441-4448](MASTER-BUILD-SPEC-2026-08.md#L4441-L4448) · August requirement — Keep the Google search spam, game-page ads and placement policy references with the release checks.
- [ ] [END · End of Master Specification (changelog, status)](MASTER-BUILD-SPEC-2026-08.md#L4452-L4462)
  - [ ] [L4454](MASTER-BUILD-SPEC-2026-08.md#L4454) · August requirement — Keep a changelog, versioned schema and current implementation record.
  - [ ] [L4459-4461](MASTER-BUILD-SPEC-2026-08.md#L4459-L4461) · August requirement — Retain Appendix D as the source of reusable engineering requirements.
- [ ] [D1 · Domain Model Overview](MASTER-BUILD-SPEC-2026-08.md#L4463-L4566)
  - [ ] [L4465-4476][r468] · X001.4 / X115.1 — Model users, usernames, avatars, preferences, favorite sports and teams, safety flags and roles as identity data.
  - [ ] [L4478-4488](MASTER-BUILD-SPEC-2026-08.md#L4478-L4488) · August requirement — Represent sport, country, region, player, team, league, competition, season and venue in the sports data model.
  - [ ] [L4489-4493][r269] · D03.1 / X113.7 — Connect statistical records with roster snapshots, transfers, contracts and historical snapshots.
  - [ ] [L4495-4506][r747] · D77.1 — Keep definitions, modes, puzzles, answers, sessions, attempts, scores, results, daily instances and game versions distinct.
  - [ ] [L4508-4517][r77] · D84.6 — Represent the save, world, club, manager, staff, squad, finances and facilities together.
  - [ ] [L4518-4522][r296] · D27.1 — Persist relationships, objectives, events, competition and match state with the simulation.
  - [ ] [L4524-4533][r813] · D82.1 — Account for friends, follows, challenges, rooms, private leagues, tournaments, notifications and shared results.
  - [ ] [L4535-4544][r733] · X082.2 / X082.7 / X083.8 — Keep currency, wallet and transaction records alongside rewards, cards, packs, collections and upgrades.
  - [ ] [L4546-4554](MASTER-BUILD-SPEC-2026-08.md#L4546-L4554) · August requirement — Model news, headlines, polls, records, guides, frequently asked questions and release notes.
  - [ ] [L4556-4563][r41] · X116.7 / X115.8 — Keep reports, moderation actions, data conflicts, import jobs, deployments and feature flags traceable.
- [ ] [D2 · Database Design Principles](MASTER-BUILD-SPEC-2026-08.md#L4567-L4590)
  - [ ] [L4569-4572][r790] · X113.4 / X113.7 — Key entities by stable IDs. Use season IDs for historical states, snapshot or version IDs for changes and foreign keys where supported.
  - [ ] [L4573-4579](MASTER-BUILD-SPEC-2026-08.md#L4573-L4579) · August requirement — Index player lookups by sport and current or historical team. Cover team lookups by league or season and competitions by season.
  - [ ] [L4580-4582][r36] · X116.5 — Index results by user, rankings by score and date and reports by status and priority.
  - [ ] [L4583-4585](MASTER-BUILD-SPEC-2026-08.md#L4583-L4585) · August requirement — Preserve immutable history, store UTC timestamps with local display and use integer or decimal amounts for exact accounting.
  - [ ] [L4586-4587](MASTER-BUILD-SPEC-2026-08.md#L4586-L4587) · August requirement — Use transactions for ranking, currency and save changes. Validate score, level, currency and achievements on the server.
- [ ] [D3 · Example User Table](MASTER-BUILD-SPEC-2026-08.md#L4591-L4616)
  - [ ] [L4593-4601](MASTER-BUILD-SPEC-2026-08.md#L4593-L4601) · August requirement — Check user ID, creation and update times, username reference, email provider, last login, account status and moderation status.
  - [ ] [L4602-4611][r469] · X001.4 / D77.6 — Cover time zone, locale, favorite sport, avatar, level, XP, Ball IQ, current and longest streak and last daily activity.
  - [ ] [L4613](MASTER-BUILD-SPEC-2026-08.md#L4613) · August requirement — Give derived metrics one documented authority. Require a specific caching reason for additional stored copies.
- [ ] [D4 · Example Game Result Table](MASTER-BUILD-SPEC-2026-08.md#L4617-L4640)
  - [ ] [L4619-4627][r748] · D77.1 — Tie result ID to user, game, mode, puzzle, session and start and completion times.
  - [ ] [L4628-4635](MASTER-BUILD-SPEC-2026-08.md#L4628-L4635) · August requirement — Keep raw and normalized scores, leaderboard points, accuracy, completion milliseconds, attempts, version and metadata.
  - [ ] [L4637](MASTER-BUILD-SPEC-2026-08.md#L4637) · August requirement — Restrict changes to finalized results to explicit audited corrections.
- [ ] [D5 · Leaderboard Architecture](MASTER-BUILD-SPEC-2026-08.md#L4641-L4665)
  - [ ] [L4643-4650](MASTER-BUILD-SPEC-2026-08.md#L4643-L4650) · August requirement — Append results, aggregate in jobs, materialize rankings, cache popular views and paginate on the server. Avoid scanning every result per visit.
  - [ ] [L4652-4662](MASTER-BUILD-SPEC-2026-08.md#L4652-L4662) · August requirement — Test daily, weekly, monthly, season, lifetime, sport, game and friends rankings with an explicit tiebreak for each.
- [ ] [D6 · Score Normalization](MASTER-BUILD-SPEC-2026-08.md#L4666-L4684)
  - [ ] [L4668-4673](MASTER-BUILD-SPEC-2026-08.md#L4668-L4673) · August requirement — Return raw and maximum scores, the normalized score from 0 to 100, leaderboard weight and difficulty multiplier for each game.
  - [ ] [L4675-4681](MASTER-BUILD-SPEC-2026-08.md#L4675-L4681) · August requirement — Test raw divided by maximum times 100 before applying game weights. Check long and short games for comparable credit.
- [ ] [D7 · XP vs Score](MASTER-BUILD-SPEC-2026-08.md#L4685-L4704)
  - [ ] [L4687-4696](MASTER-BUILD-SPEC-2026-08.md#L4687-L4696) · August requirement — Separate a game's score, the XP earned for progression and the Ball IQ skill measure.
  - [ ] [L4698-4701](MASTER-BUILD-SPEC-2026-08.md#L4698-L4701) · August requirement — Use normalized competitive points. Verify that four hours in a simulator cannot alone produce the top trivia rank.
- [ ] [D8 · API Layer](MASTER-BUILD-SPEC-2026-08.md#L4705-L4740)
  - [ ] [L4707-4715][r78] · D84.6 / D79.6 — Map account, profile, statistics, achievements and saves reads to the proposed domain API.
  - [ ] [L4716-4720][r19] · D77.1 / X116.1 — Map session and result submission, game definition, daily instance and game-specific report operations.
  - [ ] [L4721-4725](MASTER-BUILD-SPEC-2026-08.md#L4721-L4725) · August requirement — Cover leaderboard, ticker, competition, team and player reads against the suggested endpoints.
  - [ ] [L4727-4731][r79] · D84.6 — Verify simulation save creation, retrieval, advancement and actions against the original route examples.
  - [ ] [L4732-4737][r390] · D34.6 — Cover transfer and contract offers, tactics and substitutions. Verify authorization on every write.
- [ ] [D9 · Server Authoritative Game Flow](MASTER-BUILD-SPEC-2026-08.md#L4741-L4762)
  - [ ] [L4743-4746](MASTER-BUILD-SPEC-2026-08.md#L4743-L4746) · August requirement — Have the server issue a session ID and puzzle or state seed before play. Collect the final actions or result against that session.
  - [ ] [L4747-4752](MASTER-BUILD-SPEC-2026-08.md#L4747-L4752) · August requirement — Verify the puzzle, rules, time, answer and score on the server.
  - [ ] [L4753-4759](MASTER-BUILD-SPEC-2026-08.md#L4753-L4759) · August requirement — Record the result, award XP and leaderboard points, update profile aggregates and return the canonical result for display. Reject client-selected ranking scores.
- [ ] [D10 · Feature Flags](MASTER-BUILD-SPEC-2026-08.md#L4763-L4783)
  - [ ] [L4765-4772](MASTER-BUILD-SPEC-2026-08.md#L4765-L4772) · August requirement — Gate game versions, beta features, experimental matchmaking, scoring changes, redesigns, migrations and new ad placements with feature flags.
  - [ ] [L4774-4778](MASTER-BUILD-SPEC-2026-08.md#L4774-L4778) · August requirement — Test individual user, percentage, administrator and environment rollout scopes.
  - [ ] [L4780][r82] · X117.7 — Retain features that existing saves or links still reference.
- [ ] [D11 · Game Registry](MASTER-BUILD-SPEC-2026-08.md#L4784-L4814)
  - [ ] [L4786-4794](MASTER-BUILD-SPEC-2026-08.md#L4786-L4794) · August requirement — Check every game registry entry for a stable ID, slug, title, sport, category, status and engine.
  - [ ] [L4795-4802][r474] · X002.4 — Verify daily, indexing, multiplayer and premium settings, leaderboard weight, current version and release and update dates.
  - [ ] [L4804-4811][r472] · X002.2 — Use one registry for navigation and discovery. Distinguish active, beta, experimental, deprecated and archived entries.
- [ ] [D12 · Game Versioning](MASTER-BUILD-SPEC-2026-08.md#L4815-L4829)
  - [ ] [L4817-4822][r785] · X112.8 — Record the game, rules and data versions with each result.
  - [ ] [L4824-4826][r779] · X112.3 — Retain prior scoring editions for existing results. Apply the new edition to new results.
- [ ] [D13 · Daily Puzzle Generation](MASTER-BUILD-SPEC-2026-08.md#L4830-L4844)
  - [ ] [L4832-4836][r749] · D77.1 — Build the daily candidate pool, validate entries, estimate difficulty and remove duplicates.
  - [ ] [L4837-4839][r750] · D77.1 — Publish and freeze the daily instance, then monitor reports against it.
  - [ ] [L4840-4841][r753] · D77.2 — Give a critical emergency replacement a new version. Preserve the original completed results.
- [ ] [D14 · Puzzle Generation Tests](MASTER-BUILD-SPEC-2026-08.md#L4845-L4861)
  - [ ] [L4847-4851][r658] · D73.3 — Require one intended answer unless the game allows several. Resolve every clue against a real entity with matching dates.
  - [ ] [L4852-4854][r659] · D73.3 — Validate positions, sport, team and league for each generated puzzle.
  - [ ] [L4855-4858](MASTER-BUILD-SPEC-2026-08.md#L4855-L4858) · August requirement — Check difficulty bounds, prohibited data, repeat cooldown and scoring metadata before release.
- [ ] [D15 · Game UI State Machine](MASTER-BUILD-SPEC-2026-08.md#L4862-L4878)
  - [ ] [L4864-4869][r755] · D77.5 — Define the idle, loading, ready, playing and paused states for each game.
  - [ ] [L4870-4875](MASTER-BUILD-SPEC-2026-08.md#L4870-L4875) · August requirement — Model success, failure, results and errors explicitly. Verify that incompatible states cannot appear together.
- [ ] [D16 · Global Loading Experience](MASTER-BUILD-SPEC-2026-08.md#L4879-L4897)
  - [ ] [L4881-4887](MASTER-BUILD-SPEC-2026-08.md#L4881-L4887) · August requirement — Show a loading skeleton or cached content with progress and a retry route. Keep the page visible.
  - [ ] [L4889-4894](MASTER-BUILD-SPEC-2026-08.md#L4889-L4894) · August requirement — Identify the actual task while loading the match engine or player data and preparing saves. Reject randomly advancing progress indicators.
- [ ] [D17 · Global Error Experience](MASTER-BUILD-SPEC-2026-08.md#L4898-L4910)
  - [ ] [L4900-4904][r20] · X012.1 / X012.2 / X116.1 — Explain a failure, state whether progress is safe and offer retry and reporting from that screen.
  - [ ] [L4906-4907][r507] · X012.2 / X012.8 — Test a failed result submission, keeping the local session and preventing a double award on retry.
- [ ] [D18 · Sports Data Import Pipeline](MASTER-BUILD-SPEC-2026-08.md#L4911-L4933)
  - [ ] [L4913-4917][r788] · X113.3 / X113.4 — Fetch, parse and normalize each sports feed. Validate the rows and resolve identity conflicts before accepting changes.
  - [ ] [L4918-4923][r792] · X113.7 — Compare against the previous snapshot, review material changes, version and publish, invalidate affected caches and rerun regressions.
  - [ ] [L4925-4930](MASTER-BUILD-SPEC-2026-08.md#L4925-L4930) · August requirement — Require review when a player moves, a competition changes format, league membership changes or a player changes position or retirement status.
- [ ] [D19 · Data Diff View](MASTER-BUILD-SPEC-2026-08.md#L4934-L4944)
  - [ ] [L4936-4939](MASTER-BUILD-SPEC-2026-08.md#L4936-L4939) · August requirement — Show administrators the previous and new value for age, club and league. Retain all three source examples.
  - [ ] [L4941](MASTER-BUILD-SPEC-2026-08.md#L4941) · August requirement — Support explicit acceptance or rejection of changes on manually reviewed imports.
- [ ] [D20 · Historical Snapshot Rule](MASTER-BUILD-SPEC-2026-08.md#L4945-L4958)
  - [ ] [L4947-4950][r270] · D03.1 — After a live player edit, compare the saved 2005–06 Barcelona squad to its original record.
  - [ ] [L4952-4955][r271] · D03.1 / X113.7 — Resolve season, roster and rules versions from a historical save.
- [ ] [D21 · World Simulation](MASTER-BUILD-SPEC-2026-08.md#L4959-L4979)
  - [ ] [L4961-4965][r131] · D08.5 / D14.4 — Check every fixture, transfer, injury and development change when advancing the management world to another event.
  - [ ] [L4966-4967][r213] · D46.3 / D47.1 — Review retirements and new players after a rollover. Check for duplicate identities, return from a loan and any agreed postponement.
  - [ ] [L4968-4971](MASTER-BUILD-SPEC-2026-08.md#L4968-L4971) · August requirement — Carry staff, finances, board decisions and media stories into the new world state.
  - [ ] [L4973-4976][r286] · D03.4 — Test a detailed user club, intermediate rivals and simplified remote leagues across promotions, job moves and transfers.
- [ ] [D22 · Simulation Determinism](MASTER-BUILD-SPEC-2026-08.md#L4980-L4996)
  - [ ] [L4982-4988][r253] · D03.6 / D42.1 — Use seeded decisions to reproduce reports, season playback, checks and failures in the same world.
  - [ ] [L4990-4993](MASTER-BUILD-SPEC-2026-08.md#L4990-L4993) · August requirement — Keep world, match and event seeds. Verify that inspecting one decision never advances a separate random stream.
- [ ] [D23 · Match Simulation Model](MASTER-BUILD-SPEC-2026-08.md#L4997-L5026)
  - [ ] [L4999-5001][r106] · D12.2 / D12.4 / D23.3 — Compare the raw XI and match strength with a form change. Track the position cost separately.
  - [ ] [L5002-5005][r241] · D40.3 / D40.4 — Check how tactics, fatigue, injuries and morale affect the same matchup.
  - [ ] [L5006][r110] · X006.4 / D12.4 — Use the same form adjustment in the lineup and simulation. Only rated appearances move the window.
  - [ ] [L5007-5009][r227] · D39.2 — Model home advantage, weather where relevant and sourced, and competition context.
  - [ ] [L5011-5016][r246] · D40.5 / D42.3 — Reconcile score, shots, shots on target, possession and corners with the match.
  - [ ] [L5017-5021][r247] · D40.5 / D42.1 / D42.4 — Keep cards, fouls, substitutions and player ratings consistent with the event timeline.
  - [ ] [L5023][r255] · D42.2 — Across repeated matches require measurable differences from team strength and preparation while still allowing upsets.
- [ ] [D24 · Event Probability Model](MASTER-BUILD-SPEC-2026-08.md#L5027-L5042)
  - [ ] [L5029-5036][r242] · D40.3 — Include time, score, team strength, tactics, fatigue, role and recent events when calculating the chance of each event.
  - [ ] [L5038-5039](MASTER-BUILD-SPEC-2026-08.md#L5038-L5039) · August requirement — Confirm a trailing side usually takes more attacking risks in the final ten minutes when its tactics allow that response.
- [ ] [D25 · Match Presentation Engine](MASTER-BUILD-SPEC-2026-08.md#L5043-L5059)
  - [ ] [L5045-5056][r248] · D40.5 / D42.1 — Drive commentary, animation, statistics, score, timeline and crowd reaction from the same match event. Presentation changes must leave the simulation intact.
- [ ] [D26 · Match Event Types](MASTER-BUILD-SPEC-2026-08.md#L5060-L5143)
  - [ ] [L5062-5082][r231] · D40.1 / D42.1 — Exercise the full football feed including deflections, throw-ins, offside, three penalty outcomes, VAR, substitutions, injury and phase boundaries.
  - [ ] [L5084-5096][r232] · D40.1 / D42.1 — Replay basketball possessions, shots of each value, free throws, rebounds, assists, steals, blocks, fouls, timeouts, substitutions and quarter endings.
  - [ ] [L5098-5113][r233] · D40.1 / D42.1 — Check each gridiron event from snap to full time. Include complete and incomplete passes, runs, turnovers, sacks, fumbles, punts, scores, penalties and timeouts.
  - [ ] [L5115-5126][r234] · D40.1 / D42.1 — Reconcile pitches, balls, strikes, fouls, walks, hits, home runs, stolen bases, errors, outs and innings with the baseball line score.
  - [ ] [L5128-5138][r235] · D40.1 / D42.1 — Verify hockey shots, goals, saves, rebounds, hits, penalties, power plays, faceoffs, periods and overtime.
  - [ ] [L5140](MASTER-BUILD-SPEC-2026-08.md#L5140) · August requirement — Reuse the basketball event model for WNBA and enforce its separate roster and schedule rules.
- [ ] [D27 · Soccer Match Animation V1](MASTER-BUILD-SPEC-2026-08.md#L5144-L5164)
  - [ ] [L5146-5158](MASTER-BUILD-SPEC-2026-08.md#L5146-L5158) · August requirement — Start with a 2D pitch and 22 players. Test positional anchors, movement, possession, passes, shot paths, keeper responses and distinct animations.
  - [ ] [L5160-5161](MASTER-BUILD-SPEC-2026-08.md#L5160-L5161) · August requirement — Avoid persistent label overlap and allow tapping or clicking a player for details.
- [ ] [D28 · Soccer Match Animation V2](MASTER-BUILD-SPEC-2026-08.md#L5165-L5178)
  - [ ] [L5167-5175](MASTER-BUILD-SPEC-2026-08.md#L5167-L5175) · August requirement — Add contextual movement and spacing, defensive lines, attacking runs, pressing, counterattacks, set pieces and corner routines.
- [ ] [D29 · Soccer Match Animation V3](MASTER-BUILD-SPEC-2026-08.md#L5179-L5192)
  - [ ] [L5181-5189](MASTER-BUILD-SPEC-2026-08.md#L5181-L5189) · August requirement — Consider higher fidelity sprites, skeletal animation, camera work, crowd, stadium effects and audio commentary once the underlying simulation is reliable.
- [ ] [D30 · Club Manager Home Screen](MASTER-BUILD-SPEC-2026-08.md#L5193-L5220)
  - [ ] [L5195-5200][r310] · D05.1 / D43.1 / D27.4 — The Club Manager home screen shows the next fixture and league position alongside board confidence, fan confidence and player morale.
  - [ ] [L5201-5206][r297] · D28.5 / D27.1 — At a glance, check window status, injuries, finances, inbox, active objective and manager XP after each advance.
  - [ ] [L5208-5213](MASTER-BUILD-SPEC-2026-08.md#L5208-L5213) · August requirement — Open squad, tactics, transfers, staff and academy directly from the manager home screen and return to the same career.
  - [ ] [L5214-5217](MASTER-BUILD-SPEC-2026-08.md#L5214-L5217) · August requirement — Offer direct access to finances, competitions, news and facilities from the same screen.
- [ ] [D31 · Club Manager inbox](MASTER-BUILD-SPEC-2026-08.md#L5221-L5240)
  - [ ] [L5223-5229][r349] · D06.1 / D29.6 / D37.6 / D26.1 — Generate actionable inbox messages for player requests, contract requests, scouting results and staff offers from actual events.
  - [ ] [L5230-5233][r327] · D06.2 / D28.4 / D38.5 / D33.5 — Surface board requests, sponsorship opportunities, injury updates and transfer bids while action is still possible.
  - [ ] [L5234-5237][r435] · D06.4 / D45.3 — A media request or federation notice links to its event. Present responses and their costs where a decision is required.
- [ ] [D32 · Club Manager message consequences](MASTER-BUILD-SPEC-2026-08.md#L5241-L5256)
  - [ ] [L5243-5248][r311] · D67.6 / D27.4 — Measure trust changes for players, staff, board, fans and media separately after a reply.
  - [ ] [L5249-5253][r335] · D06.6 / D28.5 — Record the choice, finances and morale, then check that the decision can affect the likelihood of later events.
- [ ] [D33 · Club Manager negotiation timer](MASTER-BUILD-SPEC-2026-08.md#L5257-L5269)
  - [ ] [L5259-5264][r188] · D33.5 / D36.5 / X023.7 — Track negotiating patience, relationship, deadline, counters and the walk-away threshold per negotiation.
  - [ ] [L5266](MASTER-BUILD-SPEC-2026-08.md#L5266) · August requirement — Compare talks with different leverage and patience. Allow talks to break down at different points.
- [ ] [D34 · Club Manager transfer AI](MASTER-BUILD-SPEC-2026-08.md#L5270-L5285)
  - [ ] [L5272-5277][r385] · D32.1 / D34.1 — When another club bids, compare its available budget, squad need, age profile, valuation and tactical fit.
  - [ ] [L5278-5282](MASTER-BUILD-SPEC-2026-08.md#L5278-L5282) · August requirement — Separate reputation, manager preference, rivalry, prior relationship and financial pressure in the club’s transfer decisions.
- [ ] [D35 · Club Manager player value model](MASTER-BUILD-SPEC-2026-08.md#L5286-L5304)
  - [ ] [L5288-5293][r104] · D34.1 / D12.1 / D46.5 — Check that ability, potential, age, contract term and positional scarcity each affect the simulated asking price.
  - [ ] [L5294][r111] · D12.4 — Check changes to performance and price after the third appearance and once older performances leave the window.
  - [ ] [L5295-5299][r378] · D34.1 / D29.5 — Review reputation, league level, market trend, demand and injuries independently of recent form.
  - [ ] [L5301][r112] · D34.1 / D12.4 — Label market value as an estimate in the simulation and distinguish it from the negotiated fee.
- [ ] [D36 · Player contract system](MASTER-BUILD-SPEC-2026-08.md#L5305-L5326)
  - [ ] [L5307-5309][r406] · D37.6 — Check length, wages and seasonal costs, including the youth limit. Keep bonus and clause requirements separate.
  - [ ] [L5310-5314][r187] · D34.5 / X023.5 — Separate signing, appearance, goal, assist, clean sheet and trophy bonuses. Show the cost when each is earned.
  - [ ] [L5315][r184] · D34.6 / X023.1 — Keep the negotiated role on the agreement and compare it with actual minutes.
  - [ ] [L5316-5317][r185] · D37.3 / X023.3 — Retain buyout terms separately from release clauses. Test triggers from the club and player sides.
  - [ ] [L5318][r181] · D20.6 / D34.6 — Disclose the representative’s fee, who pays it and when it is deducted.
  - [ ] [L5320-5323][r391] · D34.6 / D37.6 — Retain all three satisfaction states and explain how the terms affect the response.
- [ ] [D37 · Player morale system](MASTER-BUILD-SPEC-2026-08.md#L5327-L5349)
  - [ ] [L5329-5336][r171] · D19.1 / D19.3 / D19.6 / D20.3 — Distinguish starts from minutes. Consider wages, form, coach relationship, role and team success in feedback.
  - [ ] [L5337-5338][r393] · D06.6 / D35.2 / D66.1 — Preserve playing-time promises and account for injuries before judging whether the manager kept them.
  - [ ] [L5340-5346][r172] · D19.1 / D19.4 / D19.5 — Make morale effects on performance, transfer interest and conversations understandable and bounded.
- [ ] [D38 · Fan model](MASTER-BUILD-SPEC-2026-08.md#L5350-L5370)
  - [ ] [L5352-5357][r318] · D28.1 — Model fan reaction to results, rivalries, ticket prices, transfer policy and use of young players.
  - [ ] [L5358-5361](MASTER-BUILD-SPEC-2026-08.md#L5358-L5361) · August requirement — Include attacking style, trophies, controversial decisions and stadium investment in fan sentiment.
  - [ ] [L5363-5367](MASTER-BUILD-SPEC-2026-08.md#L5363-L5367) · August requirement — Follow the effect on attendance, mood, social reaction and pressure on the club.
- [ ] [D39 · Board model](MASTER-BUILD-SPEC-2026-08.md#L5371-L5390)
  - [ ] [L5373-5375][r305] · D27.3 — Keep results and available funds in the board decision. Avoid judging an alphabetical opening table.
  - [ ] [L5376-5380][r298] · D27.1 / D27.2 — Include brand, objectives, facilities, transfer business and the long-term plan in the board review.
  - [ ] [L5382-5383][r306] · D27.3 — Explain and debit confidence on a refusal as well as on an approval.
  - [ ] [L5384-5387][r312] · D27.4 / D27.6 — Keep patience, bonuses, warnings and dismissal risk distinct from the confidence score.
- [ ] [D40 · Sacking system](MASTER-BUILD-SPEC-2026-08.md#L5391-L5408)
  - [ ] [L5393-5399][r303] · D27.2 / D27.4 — Before dismissal, surface the cause, confidence, target, projected risk and trend.
  - [ ] [L5401-5405][r313] · D27.4 — Review visible states from secure through review, risk and final warning.
- [ ] [D41 · Media system](MASTER-BUILD-SPEC-2026-08.md#L5409-L5429)
  - [ ] [L5411-5416][r254] · D45.3 / D42.1 — Derive breaking news, match previews and match reports from events in the saved world.
  - [ ] [L5417-5421][r314] · D45.2 / D45.4 / D27.4 — Distinguish rumors, completed transfers, injury reports, controversies and board pressure. Preserve later corrections.
  - [ ] [L5422-5424][r202] · D22.1 / D42.5 / D45.6 — Check award coverage, tactical analysis and fan reactions against the actual season and matches.
  - [ ] [L5426][r447] · D45.3 — Give every generated article a durable reference to its originating event.
- [ ] [D42 · Poll system](MASTER-BUILD-SPEC-2026-08.md#L5430-L5448)
  - [ ] [L5432-5437](MASTER-BUILD-SPEC-2026-08.md#L5432-L5437) · August requirement — Run interactive polls on potential sales, award winners and who should start. Keep players and lineups consistent with the current world.
  - [ ] [L5439-5445](MASTER-BUILD-SPEC-2026-08.md#L5439-L5445) · August requirement — Show vote counts, percentages and the result. If predictions are offered, check accuracy after the outcome. Keep questions neutral.
- [ ] [D43 · Ticker source of truth](MASTER-BUILD-SPEC-2026-08.md#L5449-L5458)
  - [ ] [L5451-5455](MASTER-BUILD-SPEC-2026-08.md#L5451-L5455) · August requirement — Filter one shared live-event feed for each page. Verify that the same event cannot show conflicting hardcoded results.
- [ ] [D44 · Live ticker failure modes](MASTER-BUILD-SPEC-2026-08.md#L5459-L5472)
  - [ ] [L5461-5464](MASTER-BUILD-SPEC-2026-08.md#L5461-L5464) · August requirement — Show the timestamp of the last update when live data is late and label scores as delayed where appropriate.
  - [ ] [L5466-5469](MASTER-BUILD-SPEC-2026-08.md#L5466-L5469) · August requirement — With no data show “Live scores temporarily unavailable.” Leave the score unknown.
- [ ] [D45 · Sports hubs](MASTER-BUILD-SPEC-2026-08.md#L5473-L5488)
  - [ ] [L5475-5480][r543] · D04.1 / D77.1 — Each sport hub needs a hero, Play Today, live coverage, flagship links and links to the playing and management careers.
  - [ ] [L5481-5485](MASTER-BUILD-SPEC-2026-08.md#L5481-L5485) · August requirement — Provide routes from the same hub to conquest, drafts, quick play, the full list and relevant questions and answers.
- [ ] [D46 · Game page SEO template](MASTER-BUILD-SPEC-2026-08.md#L5489-L5510)
  - [ ] [L5491-5498](MASTER-BUILD-SPEC-2026-08.md#L5491-L5498) · August requirement — Check the game title, free sport category, brand and description against the page templates. Use the game name as the primary heading.
  - [ ] [L5500-5507](MASTER-BUILD-SPEC-2026-08.md#L5500-L5507) · August requirement — Give each game original introductory text, instructions, scoring, a playable area and links to related games.
- [ ] [D47 · Structured data](MASTER-BUILD-SPEC-2026-08.md#L5511-L5523)
  - [ ] [L5513-5516](MASTER-BUILD-SPEC-2026-08.md#L5513-L5516) · August requirement — Use supported, valid structured data for the site, breadcrumbs and game or web app when applicable.
  - [ ] [L5517-5520](MASTER-BUILD-SPEC-2026-08.md#L5517-L5520) · August requirement — Use Article for genuine articles. Only describe visible FAQs when search guidance supports them. Never invent reviews or ratings.
- [ ] [D48 · Internal linking](MASTER-BUILD-SPEC-2026-08.md#L5524-L5536)
  - [ ] [L5526-5533](MASTER-BUILD-SPEC-2026-08.md#L5526-L5533) · August requirement — From each game reach the sport hub, related games, flagship, careers, management and daily rounds. Investigate pages with no incoming links.
- [ ] [D49 · Performance budget](MASTER-BUILD-SPEC-2026-08.md#L5537-L5550)
  - [ ] [L5539-5545](MASTER-BUILD-SPEC-2026-08.md#L5539-L5545) · August requirement — Keep separate performance budgets for home JavaScript, images, font count, API calls, layout shifts and main-thread work.
  - [ ] [L5547](MASTER-BUILD-SPEC-2026-08.md#L5547) · August requirement — Verify that heavy game engines load dynamically. Inspect actual first-load requests.
- [ ] [D50 · Game engine code split](MASTER-BUILD-SPEC-2026-08.md#L5551-L5573)
  - [ ] [L5553-5558](MASTER-BUILD-SPEC-2026-08.md#L5553-L5558) · August requirement — Limit home initialization to the shared shell, profile preview, live ticker and lightweight game cards.
  - [ ] [L5560-5564](MASTER-BUILD-SPEC-2026-08.md#L5560-L5564) · August requirement — Opening Soccer Career loads the player engine, soccer data, controls and animation assets on demand.
  - [ ] [L5566-5570](MASTER-BUILD-SPEC-2026-08.md#L5566-L5570) · August requirement — Opening Club Manager loads management, competition, finance and transfer code on demand.
- [ ] [D51 · Accessibility acceptance](MASTER-BUILD-SPEC-2026-08.md#L5574-L5588)
  - [ ] [L5576-5580][r483] · D83.3 / X011.8 — Apply keyboard, accessible name, focus and motion checks in each game.
  - [ ] [L5581-5583][r493] · D83.5 / X012.2 / X012.5 — Read errors at increased text size, announce the affected action and keep touch recovery controls reachable.
  - [ ] [L5585][r502] · X011.4 — For reflex games, review a non-reflex option where feasible and document which decisions can be preserved.
- [ ] [D52 · Moderation system](MASTER-BUILD-SPEC-2026-08.md#L5589-L5609)
  - [ ] [L5591-5598][r805] · X115.5 — Include usernames, biographies, team and club names, messages, public league names and shared text in moderation.
  - [ ] [L5600-5606][r808] · X115.7 / X115.8 — Check local screening, backend validation, reporting and administrative overrides. Test ordinary sports terms containing a flagged substring.
- [ ] [D53 · Reserved names](MASTER-BUILD-SPEC-2026-08.md#L5610-L5624)
  - [ ] [L5612-5621](MASTER-BUILD-SPEC-2026-08.md#L5612-L5621) · August requirement — Reserve admin, moderator, support, DoUKnowBall, system, official and verified names. Include recognizable impersonation variants.
- [ ] [D54 · Friend system](MASTER-BUILD-SPEC-2026-08.md#L5625-L5642)
  - [ ] [L5627-5632][r800] · X115.4 — Support sending, accepting and declining friend requests. Distinguish removing a friend from blocking them.
  - [ ] [L5634-5639][r798] · X115.1 / X115.3 — Keep follow, mute and direct challenges as separate actions. Keep private account details out of every friend view.
- [ ] [D55 · Blocking](MASTER-BUILD-SPEC-2026-08.md#L5643-L5652)
  - [ ] [L5645-5649][r801] · X115.4 — Verify that a blocked person cannot challenge, follow or send interactions and disappears from friend lists.
- [ ] [D56 · Notification system](MASTER-BUILD-SPEC-2026-08.md#L5653-L5669)
  - [ ] [L5655-5659](MASTER-BUILD-SPEC-2026-08.md#L5655-L5659) · August requirement — Set independent notification preferences for streaks, challenges, friend requests and achievements.
  - [ ] [L5660-5666][r630] · X099.5 — Give dynasty events, transfer offers and career events separate settings. Avoid repeated alerts.
- [ ] [D57 · Save UI](MASTER-BUILD-SPEC-2026-08.md#L5670-L5691)
  - [ ] [L5672-5676][r63] · D01.3 / D03.5 — Show game, save name, club or athlete and season together when selecting a slot.
  - [ ] [L5677-5679][r66] · D01.5 / X117.2 / X003.1 / X003.6 — Keep last played, progress and last result distinct from the time the save was written.
  - [ ] [L5681-5684][r56] · D01.1 / D84.1 / X117.3 — Continue, rename and duplicate independently. A branch should resume from the selected slot with its pending decision.
  - [ ] [L5685-5688][r64] · D01.3 — Keep archive and deletion separate. Confirm deletion and verify that cancelling leaves every slot untouched.
- [ ] [D58 · Save recovery](MASTER-BUILD-SPEC-2026-08.md#L5692-L5704)
  - [ ] [L5694-5699][r68] · D84.4 — Retain validation, versioning, atomic writes, rollback and a recoverable backup for each long career.
  - [ ] [L5701][r69] · D84.4 — Simulate an interrupted or refused write before replacing the last known valid save.
- [ ] [D59 · Game routing](MASTER-BUILD-SPEC-2026-08.md#L5705-L5717)
  - [ ] [L5707-5714](MASTER-BUILD-SPEC-2026-08.md#L5707-L5714) · August requirement — Verify that each game has a canonical route. Follow older links, including /game, /games and /play variants, and retain the intended mode and slot.
- [ ] [D60 · Analytics dashboard](MASTER-BUILD-SPEC-2026-08.md#L5718-L5744)
  - [ ] [L5720-5725](MASTER-BUILD-SPEC-2026-08.md#L5720-L5725) · August requirement — Extend D142 with weekly and monthly active users, games per user and session length. Use the aggregate data and privacy rules in December 28.6.
  - [ ] [L5726-5733](MASTER-BUILD-SPEC-2026-08.md#L5726-L5733) · August requirement — For the whole site, measure retention, completion, abandonment, sharing, account conversion, save continuation, reports and errors. Compare rates with the daily counts in D142.
  - [ ] [L5735-5741](MASTER-BUILD-SPEC-2026-08.md#L5735-L5741) · August requirement — Extend the per-game starts, completions and average time in D143 with average score, repeat plays and retention.
- [ ] [D61 · Flagship game KPIs](MASTER-BUILD-SPEC-2026-08.md#L5745-L5766)
  - [ ] [L5747-5752](MASTER-BUILD-SPEC-2026-08.md#L5747-L5752) · August requirement — For Club Manager, measure new and continued saves, seasons completed, average age of a save and return rate.
  - [ ] [L5754-5758](MASTER-BUILD-SPEC-2026-08.md#L5754-L5758) · August requirement — Separate Soccer Career starts, completions, average seasons played and interactive drill completion. Do not treat a drill attempt as a completed career.
  - [ ] [L5760-5763](MASTER-BUILD-SPEC-2026-08.md#L5760-L5763) · August requirement — Measure daily puzzle participation, next-day return and sharing separately.
- [ ] [D62 · Game experimentation](MASTER-BUILD-SPEC-2026-08.md#L5767-L5780)
  - [ ] [L5769-5775](MASTER-BUILD-SPEC-2026-08.md#L5769-L5775) · August requirement — Support experiments on home ordering, action wording, previews, instructions, results and sharing.
  - [ ] [L5777](MASTER-BUILD-SPEC-2026-08.md#L5777) · August requirement — Keep scoring consistent for competitors on the same leaderboard during experiments. Separate incompatible scoring groups.
- [ ] [D63 · Design system](MASTER-BUILD-SPEC-2026-08.md#L5781-L5801)
  - [ ] [L5783-5790][r494] · D83.5 — Reuse type, spacing, card corners, buttons, chips, tables and tabs across pages. Check them with scaled text.
  - [ ] [L5791-5798][r484] · D83.3 / D83.4 — Use shared dialogs, tooltips, stat displays, badges, status colors and animation timing. Check high contrast and reduced motion.
- [ ] [D64 · Sports visual language](MASTER-BUILD-SPEC-2026-08.md#L5802-L5819)
  - [ ] [L5804-5816](MASTER-BUILD-SPEC-2026-08.md#L5804-L5816) · August requirement — Keep a common brand with distinct accents for soccer, basketball, football, baseball, hockey, WNBA, college, racing, tennis and golf.
- [ ] [D65 · Iconography](MASTER-BUILD-SPEC-2026-08.md#L5820-L5829)
  - [ ] [L5822-5826](MASTER-BUILD-SPEC-2026-08.md#L5822-L5826) · August requirement — Use one icon family. Add a label or accessible explanation wherever the meaning of an icon is unclear.
- [ ] [D66 · Table design](MASTER-BUILD-SPEC-2026-08.md#L5830-L5841)
  - [ ] [L5832-5835][r495] · X005.6 / D83.5 — Align numeric columns. Keep headers readable and allow horizontal scrolling on a phone even when the player chooses more columns.
  - [ ] [L5836-5838][r489] · D83.4 — Highlight the relevant row, retain a clear status and limit abbreviations, including in high contrast.
- [ ] [D67 · Match center mobile](MASTER-BUILD-SPEC-2026-08.md#L5842-L5855)
  - [ ] [L5844-5850][r239] · D40.2 / D40.5 / D40.6 — Check the scoreboard, timeline, key statistics, lineup, substitutions and tabs together in mobile match play.
  - [ ] [L5852][r530] · X005.6 — Avoid squeezing the full table into the phone viewport. Keep extra columns available.
- [ ] [D68 · Club Manager mobile](MASTER-BUILD-SPEC-2026-08.md#L5856-L5867)
  - [ ] [L5858-5864][r496] · D83.5 / D83.6 — Give Club Manager mobile bottom navigation, a sticky action area, expandable cards and tabs for dense views. Preserve access to the actions without dragging or shrinking text.
- [ ] [D69 · Player profile component](MASTER-BUILD-SPEC-2026-08.md#L5868-L5886)
  - [ ] [L5870-5875](MASTER-BUILD-SPEC-2026-08.md#L5870-L5875) · August requirement — Use a shared player card with an avatar or image, name, team, position and age.
  - [ ] [L5876-5883][r520] · X004.1 — Show rating, status, country and quick statistics, with access to the same player details wherever the card appears.
- [ ] [D70 · Team profile component](MASTER-BUILD-SPEC-2026-08.md#L5887-L5899)
  - [ ] [L5889-5896](MASTER-BUILD-SPEC-2026-08.md#L5889-L5896) · August requirement — Use a common team card with crest, name, country, league, record, current form and key players.
- [ ] [D71 · Flag component](MASTER-BUILD-SPEC-2026-08.md#L5900-L5913)
  - [ ] [L5902-5910](MASTER-BUILD-SPEC-2026-08.md#L5902-L5910) · August requirement — Use one CountryFlag component with country code and name, size, a visible name toggle and accessible text on every page.
- [ ] [D72 · Player position compatibility](MASTER-BUILD-SPEC-2026-08.md#L5914-L5926)
  - [ ] [L5916-5920][r527] · X005.2 — Store primary, secondary and historical positions separately, with a strict or permissive compatibility mode.
  - [ ] [L5922-5923][r660] · D73.3 — Limit strict eligibility to primary and verified secondary positions. Permit configurable compatibility for fantasy games.
- [ ] [D73 · Player eligibility](MASTER-BUILD-SPEC-2026-08.md#L5927-L5940)
  - [ ] [L5929-5937][r661] · D73.3 / X081.5 — Recalculate eligibility by sport, era, team, position, active status and game restrictions so stale options cannot survive a change.
- [ ] [D74 · Current era roster policy](MASTER-BUILD-SPEC-2026-08.md#L5941-L5951)
  - [ ] [L5943-5946](MASTER-BUILD-SPEC-2026-08.md#L5943-L5946) · August requirement — For current rosters, keep the refresh date, source version and effective date together.
  - [ ] [L5948][r272] · D03.1 — Check that a failed historical roster load cannot fall back to a modern squad.
- [ ] [D75 · Sports data fallbacks](MASTER-BUILD-SPEC-2026-08.md#L5952-L5960)
  - [ ] [L5954-5957](MASTER-BUILD-SPEC-2026-08.md#L5954-L5957) · August requirement — Use a verified cache when a data source goes offline. Flag stale records where appropriate and never fabricate missing facts.
- [ ] [D76 · Competition rule test suite](MASTER-BUILD-SPEC-2026-08.md#L5961-L5976)
  - [ ] [L5963-5971][r416] · X032.2 / D43.2 / D43.5 — Test team and round counts, home and away legs, qualifying, tie resolution, knockout progression and elimination.
  - [ ] [L5973][r273] · D03.1 / X032.2 — Store known historical season fixtures for repeatable rule tests.
- [ ] [D77 · Football competition examples](MASTER-BUILD-SPEC-2026-08.md#L5977-L5990)
  - [ ] [L5979-5983][r430] · X032.2 / X032.3 — Verify group and league phase editions in both the Champions League and the Europa League.
  - [ ] [L5984-5987][r419] · D43.3 / D43.4 / X032.1 — Test a domestic league and cup, relegation and promotion, and a knockout tie played over two legs.
- [ ] [D78 · Custom league and god mode](MASTER-BUILD-SPEC-2026-08.md#L5991-L6010)
  - [ ] [L5993-5996][r777] · D81.2 / D81.4 / D81.5 — Move clubs between competitions in a custom league and set competition size and schedule.
  - [ ] [L5997-6001][r780] · X112.3 / X112.4 — Set points, qualification, relegation, cup selection and transfer rules for the custom league.
  - [ ] [L6003-6007][r775] · X113.2 / D81.1 — In God mode allow free transfers, roster edits, custom league structures and editable money.
- [ ] [D79 · Era selector](MASTER-BUILD-SPEC-2026-08.md#L6011-L6030)
  - [ ] [L6013-6022][r274] · D03.1 — Offer Current, Historical and Custom. Allow selection by the 2000s, 2010s, 2020s or a specific season.
  - [ ] [L6024-6027][r275] · D03.1 / X004.6 — Warn that data depth varies by era. Disclose gaps and never silently substitute current data.
- [ ] [D80 · Club Manager academy loop](MASTER-BUILD-SPEC-2026-08.md#L6031-L6046)
  - [ ] [L6033-6037][r121] · D29.1 / D14.1 / X029.4 / X029.5 — Scout a region, generate prospects, inspect ranges, invite a trial and evaluate the player.
  - [ ] [L6038-6041][r359] · X029.6 / X029.7 / D29.4 — Sign and develop a prospect. Follow promotions, loans and sales, retaining growth history after a move.
  - [ ] [L6043][r122] · D14.1 — Keep a range while scout knowledge is limited. Check how confidence changes with another observation.
- [ ] [D81 · Youth generation](MASTER-BUILD-SPEC-2026-08.md#L6047-L6062)
  - [ ] [L6049-6057][r123] · X029.4 / D14.1 — Each generated player needs a unique ID, name, age, position, personality, two ability ranges and development traits.
  - [ ] [L6059](MASTER-BUILD-SPEC-2026-08.md#L6059) · August requirement — Keep fictional status clear on every screen where a generated prospect can appear.
- [ ] [D82 · Staff market](MASTER-BUILD-SPEC-2026-08.md#L6063-L6072)
  - [ ] [L6065-6067][r350] · D26.1 / D26.5 — At month and season boundaries, check offers for staff, poaching, replacement and unattached staff entering the hiring pool.
  - [ ] [L6068-6069][r353] · D26.3 / D26.6 — Update staff salaries and reputation. Reconcile the wage budget and candidate history.
- [ ] [D83 · Manager market](MASTER-BUILD-SPEC-2026-08.md#L6073-L6085)
  - [ ] [L6075-6077][r315] · D26.2 / D27.5 — Compare managerial reputation and preferred tactics with a vacancy and the club’s style of play.
  - [ ] [L6078-6080](MASTER-BUILD-SPEC-2026-08.md#L6078-L6080) · August requirement — Keep manager wage demands, club preferences and job history through changes of employer.
  - [ ] [L6082][r351] · D26.2 — Verify AI hiring uses the actual club and candidate fit, including a vacancy with no good fit.
- [ ] [D84 · Career retirement](MASTER-BUILD-SPEC-2026-08.md#L6086-L6103)
  - [ ] [L6088-6094][r214] · D46.3 / X024.1 — Test voluntary exits, aging, repeated injuries, low ability, reputation and new offers as separate influences on a retirement decision.
  - [ ] [L6096-6100][r215] · X024.4 / X024.8 / X034.6 — Generate a retirement article and reconcile legacy, career statistics and honors against the saved playing record.
- [ ] [D85 · Soccer Career life events](MASTER-BUILD-SPEC-2026-08.md#L6104-L6125)
  - [ ] [L6106-6108][r613] · D65.1 / D66.6 / X093.8 — Include family and friendship events in Soccer Career. Prior commitments and shared memories should inform the next event.
  - [ ] [L6109-6110][r624] · D67.1 / D67.4 / D67.6 — Include fictional media scandals and endorsement decisions. Check reputation and partnership consequences.
  - [ ] [L6111-6112][r132] · D14.4 / D67.2 — Track injuries and transfer rumors as distinct events. Give the player a way to respond to a false rumor.
  - [ ] [L6113-6114][r621] · D66.4 / D67.6 — Test manager conflicts and fan support independently. Preserve consequences for later relationships.
  - [ ] [L6115][r194] · D21.3 / D21.4 — Apply the life event requirements to a national selection, including the decision and club consequences.
  - [ ] [L6116][r638] · D68.1 / D68.6 — Tie financial events to available income and lasting obligations.
  - [ ] [L6118-6122](MASTER-BUILD-SPEC-2026-08.md#L6118-L6122) · August requirement — Every life event needs a trigger, options, consequences and a cooldown when appropriate. Reopening a save must not apply the same decision twice.
- [ ] [D86 · Life choice safety](MASTER-BUILD-SPEC-2026-08.md#L6126-L6133)
  - [ ] [L6128-6129](MASTER-BUILD-SPEC-2026-08.md#L6128-L6129) · August requirement — Keep consequences visible in sensitive life events. Omit instructions for illegal drug use and self-harm.
  - [ ] [L6130](MASTER-BUILD-SPEC-2026-08.md#L6130) · August requirement — Make safe choices viable. Avoid a progression path that rewards the player only for taking dangerous actions.
- [ ] [D87 · Career fame](MASTER-BUILD-SPEC-2026-08.md#L6134-L6146)
  - [ ] [L6136-6139][r452] · X100.3 / X100.8 / D45.6 — Check sponsorship interest, coverage and supporter expectations at the same level of performance with different levels of fame.
  - [ ] [L6140-6143][r626] · D67.2 / D67.6 — Test transfer interest, scrutiny and the chance of an unfavorable headline as fame changes.
- [ ] [D88 · Career social media](MASTER-BUILD-SPEC-2026-08.md#L6147-L6159)
  - [ ] [L6149-6154][r440] · D45.2 / D45.6 / D67.6 / X099.7 / X100.7 — Label the social feed as part of the simulation. Include fan praise and criticism, teammate responses and transfer rumors.
  - [ ] [L6156](MASTER-BUILD-SPEC-2026-08.md#L6156) · August requirement — Keep fictional posts separate from sourced quotations. Never attribute invented remarks to a real person as fact.
- [ ] [D89 · Career brand](MASTER-BUILD-SPEC-2026-08.md#L6160-L6172)
  - [ ] [L6162-6163][r617] · D65.4 / X100.3 — Distinguish agreeing to a sponsorship from fulfilling its commitments and receiving payment.
  - [ ] [L6164-6165][r95] · X014.1 / X014.5 / X014.6 — Keep boot and apparel deals distinct from visual equipment choices. A change of outfit alone does not establish a commercial agreement.
  - [ ] [L6166-6166][r633] · X100.3 / X100.8 — Track approval, publication and audience response for commercial social posts.
  - [ ] [L6167-6167](MASTER-BUILD-SPEC-2026-08.md#L6167) · August requirement — Test business investments separately from endorsements. In Soccer Career, compare the displayed trade, both fees, the remaining cash and the statement after a purchase and sale. Retain other business opportunities for review.
  - [ ] [L6169-6169](MASTER-BUILD-SPEC-2026-08.md#L6169) · August requirement — Use fictional sponsors where licensing has not been established. Preserve this distinction in the offer, news and career history.
- [ ] [D90 · Player career legacy](MASTER-BUILD-SPEC-2026-08.md#L6173-L6190)
  - [ ] [L6175-6182][r198] · X024.8 / X034.6 / X033.8 — Reconcile games, goals, assists, trophies, awards, clubs and national records with the retirement summary.
  - [ ] [L6183-6187][r206] · X024.8 / D22.4 — Keep wealth, fan reputation and rivalries in the career summary alongside sporting highlights.
- [ ] [D91 · College dynasty atmosphere](MASTER-BUILD-SPEC-2026-08.md#L6191-L6205)
  - [ ] [L6193-6197][r587] · X052.6 / X053.3 — Use rivalry intensity, home advantage, student enthusiasm and blackout or whiteout events to calculate college atmosphere.
  - [ ] [L6198-6202](MASTER-BUILD-SPEC-2026-08.md#L6198-L6202) · August requirement — Track attendance and donor and media interest separately. Show the size and cause of the atmosphere modifier.
- [ ] [D92 · College recruiting](MASTER-BUILD-SPEC-2026-08.md#L6206-L6225)
  - [ ] [L6208-6214][r581] · D53.1 / D53.3 / X052.2 — Show recruiting stars, position, region, academics, interest and expected NIL compensation. Check how each one affects the pitch.
  - [ ] [L6215-6216][r124] · D14.1 — Retain recruit personality and development history through signing. Compare progression with the scouting projection.
  - [ ] [L6218-6222][r586] · X052.1 — Test individual and combined recruiting filters for region, position, scheme fit and minimum stars.
- [ ] [D93 · CFB custom schedule](MASTER-BUILD-SPEC-2026-08.md#L6226-L6238)
  - [ ] [L6228-6233][r589] · X053.3 / X053.5 — Protect rivalries and conference dates while selecting nonconference opponents. Show schedule strength and record future commitments.
  - [ ] [L6235][r784] · X112.6 — Reject impossible college schedules under the active league rules, including conflicts with previously agreed dates.
- [ ] [D94 · College TV rights](MASTER-BUILD-SPEC-2026-08.md#L6239-L6251)
  - [ ] [L6241-6246](MASTER-BUILD-SPEC-2026-08.md#L6241-L6246) · August requirement — A college media contract changes revenue, exposure, game windows and recruiting. Show conflicts before acceptance.
  - [ ] [L6248](MASTER-BUILD-SPEC-2026-08.md#L6248) · August requirement — Use fictional network names for partners without a license.
- [ ] [D95 · Academic system](MASTER-BUILD-SPEC-2026-08.md#L6252-L6259)
  - [ ] [L6254-6256][r584] · D54.1 / D54.2 / X051.2 / X051.7 — Limit optional grade and eligibility decisions to fictional students. Describe academic support and consequences respectfully.
- [ ] [D96 · NBA career interactive loop](MASTER-BUILD-SPEC-2026-08.md#L6260-L6278)
  - [ ] [L6262-6266][r161] · D17.2 / D19.1 / D19.3 — NBA training and games affect the player’s role. Coach conversations should reflect the last game and any earlier role agreement.
  - [ ] [L6267-6269][r180] · D20.4 / D67.1 / D67.4 — Make player contracts, media answers and endorsements separate decisions with lasting financial or reputation effects.
  - [ ] [L6271-6275][r570] · X035.4 / X036.1 / X036.2 / X037.1 — In NBA Career let the player shoot, defend, dribble and run a pick-and-roll. Carry each result into the active possession.
- [ ] [D97 · NFL career interactive loop](MASTER-BUILD-SPEC-2026-08.md#L6279-L6299)
  - [ ] [L6281-6285][r575] · X042.4 / X043.3 — In NFL Career connect quarterback reads and throw timing to route timing and catch outcomes.
  - [ ] [L6286-6287][r576] · X044.3 / X045.5 — Give the player direct control over defensive positioning and kicking in appropriate NFL roles.
  - [ ] [L6289-6292][r579] · X050.4 / X050.7 / D54.6 / X049.8 — Continue a high school or college player into the draft and a real competition for a roster spot.
  - [ ] [L6293-6296][r170] · X048.7 / D18.5 / D22.4 — Carry contract decisions and injuries through playoff selection. Include postseason performance in the NFL career legacy.
- [ ] [D98 · MLB career interactive loop](MASTER-BUILD-SPEC-2026-08.md#L6300-L6317)
  - [ ] [L6302-6306][r595] · X055.1 / X054.2 / X056.5 / X055.7 — Give MLB players actions at bat, on the mound, in the field and on the bases. Resolve the runners and score from the play.
  - [ ] [L6308-6311][r592] · X057.4 / D55.1 / X057.3 / D55.2 — Track a drafted MLB player through minor league assignments and the first call-up. Track major league service by the applicable roster rules.
  - [ ] [L6312-6314][r203] · X057.6 / D55.5 / D22.1 — Give MLB players distinct contract, arbitration and free agency decisions. Retain awards through a change of club and retirement.
- [ ] [D99 · NHL career interactive loop](MASTER-BUILD-SPEC-2026-08.md#L6318-L6336)
  - [ ] [L6320-6325][r600] · D57.5 / X060.5 / X061.2 / X061.4 — Play NHL shifts with skating, shooting, passing and defending. Give goalies their own shot and rebound decisions.
  - [ ] [L6327-6331][r604] · X062.8 / D58.5 / X062.1 / D58.2 — Trace an NHL prospect from the draft through minor league assignments. Respect contract clauses on trades.
  - [ ] [L6332-6333][r212] · D43.3 / D46.1 — Record the player’s playoff results and awards for each NHL season.
- [ ] [D100 · WNBA career](MASTER-BUILD-SPEC-2026-08.md#L6337-L6351)
  - [ ] [L6339-6343](MASTER-BUILD-SPEC-2026-08.md#L6339-L6343) · August requirement — Check WNBA roster, schedule, draft and contract rules separately on the common career engine.
  - [ ] [L6344-6348][r786] · X112.8 — Cover travel, postseason and individual awards with WNBA rules for the saved season. Retain the rules edition on reload.
- [ ] [D101 · Universal draft engine UI](MASTER-BUILD-SPEC-2026-08.md#L6352-L6373)
  - [ ] [L6354-6358][r692] · X110.2 / X110.4 — The draft header must keep round, pick, clock and remaining budget accurate after every selection.
  - [ ] [L6360-6370](MASTER-BUILD-SPEC-2026-08.md#L6360-L6370) · August requirement — Make the player pool searchable, sortable and filterable. Show the current roster beside it and confirm a selection in the footer.
- [ ] [D102 · Card engine](MASTER-BUILD-SPEC-2026-08.md#L6374-L6394)
  - [ ] [L6376-6384][r726] · X080.2 / X080.7 — Retain the card’s sport, player, season, type, rarity, rating, image and serial or cosmetic identifier. Distinguish editions of one player.
  - [ ] [L6386-6389][r727] · X080.3 / X080.8 — Check ownership, duplicates and set completion independently. A duplicate may increase quantity without completing a missing slot.
  - [ ] [L6391](MASTER-BUILD-SPEC-2026-08.md#L6391) · August requirement — Do not assign or advertise cash value for collection cards.
- [ ] [D103 · Pack engine](MASTER-BUILD-SPEC-2026-08.md#L6395-L6406)
  - [ ] [L6397-6400](MASTER-BUILD-SPEC-2026-08.md#L6397-L6400) · August requirement — Validate the card count, rarity probabilities and any guaranteed slot types for every pack.
  - [ ] [L6402-6403](MASTER-BUILD-SPEC-2026-08.md#L6402-L6403) · August requirement — Only the server chooses the pack contents. The client animates that result and cannot replace it during a retry.
- [ ] [D104 · Pack animation](MASTER-BUILD-SPEC-2026-08.md#L6407-L6423)
  - [ ] [L6409-6415](MASTER-BUILD-SPEC-2026-08.md#L6409-L6415) · August requirement — Show the pack entering, wait for the open action, then show the backdrop, silhouette, rarity cue and reveal.
  - [ ] [L6416-6420](MASTER-BUILD-SPEC-2026-08.md#L6416-L6420) · August requirement — Reveal the player and stats before showing the collection update. Skipping the animation must preserve the exact server reward.
- [ ] [D105 · Sports Bingo server logic](MASTER-BUILD-SPEC-2026-08.md#L6424-L6436)
  - [ ] [L6426-6431][r664] · D73.6 — Generate boards on the server. Return the same puzzle identifier, board and pack seed to all eligible players for a replay.
  - [ ] [L6433](MASTER-BUILD-SPEC-2026-08.md#L6433) · August requirement — Recompute results on the server using the issued board and allowable picks.
- [ ] [D106 · Conquest data model](MASTER-BUILD-SPEC-2026-08.md#L6437-L6456)
  - [ ] [L6439-6446](MASTER-BUILD-SPEC-2026-08.md#L6439-L6446) · August requirement — Give each Conquest map an ID, region polygons, team ownership, adjacency, starting state, season and mode.
  - [ ] [L6448-6453](MASTER-BUILD-SPEC-2026-08.md#L6448-L6453) · August requirement — Record attacker, defender, outcome, contested territory and time for every battle.
- [ ] [D107 · Conquest map UI](MASTER-BUILD-SPEC-2026-08.md#L6457-L6474)
  - [ ] [L6459-6466](MASTER-BUILD-SPEC-2026-08.md#L6459-L6466) · August requirement — Support map zoom, pan, hover, tap, filters, timeline and team legend.
  - [ ] [L6468-6471](MASTER-BUILD-SPEC-2026-08.md#L6468-L6471) · August requirement — On phones support pinch zoom and open territory details in a bottom sheet on tap.
- [ ] [D108 · Conquest map history](MASTER-BUILD-SPEC-2026-08.md#L6475-L6486)
  - [ ] [L6477-6483](MASTER-BUILD-SPEC-2026-08.md#L6477-L6483) · August requirement — Connect the current map, round history and turn replay to a shareable account of how territory changed.
- [ ] [D109 · Conquest multiplayer](MASTER-BUILD-SPEC-2026-08.md#L6487-L6502)
  - [ ] [L6489-6493](MASTER-BUILD-SPEC-2026-08.md#L6489-L6493) · August requirement — Assign starting territory to each claimed team. Resolve turns and transfer contested territory to the winner.
  - [ ] [L6495-6499](MASTER-BUILD-SPEC-2026-08.md#L6495-L6499) · August requirement — Give the host control of map, rules, simulation speed and team selection.
- [ ] [D110 · Private room architecture](MASTER-BUILD-SPEC-2026-08.md#L6503-L6520)
  - [ ] [L6505-6512][r815] · X091.1 / X091.2 — Store room ID, join code, host, mode, configuration, status and participants together.
  - [ ] [L6513-6517][r816] · X091.2 — Track room creation, start and end times and reject expired join codes.
- [ ] [D111 · Multiplayer anti-cheat](MASTER-BUILD-SPEC-2026-08.md#L6521-L6533)
  - [ ] [L6523-6530][r693] · X110.2 / X110.4 / X110.5 — Have the server decide timers, picks, budgets, availability and results. Clients display the accepted state.
- [ ] [D112 · Chat safety](MASTER-BUILD-SPEC-2026-08.md#L6534-L6547)
  - [ ] [L6536-6539][r799] · X115.3 / X115.4 / X115.5 — Include report, block and mute actions with any chat feature.
  - [ ] [L6540-6544](MASTER-BUILD-SPEC-2026-08.md#L6540-L6544) · August requirement — Filter profanity, limit message rates and moderate appropriately for age. Allow asynchronous challenges to work without open chat.
- [ ] [D113 · Sports party architecture](MASTER-BUILD-SPEC-2026-08.md#L6548-L6560)
  - [ ] [L6550-6557](MASTER-BUILD-SPEC-2026-08.md#L6550-L6557) · August requirement — Support twenty Sports Party mini-games through shared player, timer, score, result and leaderboard handling.
- [ ] [D114 · Tower defense architecture](MASTER-BUILD-SPEC-2026-08.md#L6561-L6577)
  - [ ] [L6563-6572](MASTER-BUILD-SPEC-2026-08.md#L6563-L6572) · August requirement — Represent tower defense heroes, towers, enemies, waves, maps, projectiles, abilities, modifiers and rewards.
  - [ ] [L6574](MASTER-BUILD-SPEC-2026-08.md#L6574) · August requirement — Use original fictional hero archetypes unless licensed.
- [ ] [D115 · Tower defense game loop](MASTER-BUILD-SPEC-2026-08.md#L6578-L6592)
  - [ ] [L6580-6583](MASTER-BUILD-SPEC-2026-08.md#L6580-L6583) · August requirement — Choose the map and heroes, place defenses and begin the wave.
  - [ ] [L6584-6589](MASTER-BUILD-SPEC-2026-08.md#L6584-L6589) · August requirement — Earn and reinvest currency, trigger abilities, survive a boss, accept rewards and unlock the next challenge.
- [ ] [D116 · Sports Empire architecture](MASTER-BUILD-SPEC-2026-08.md#L6593-L6611)
  - [ ] [L6595-6600](MASTER-BUILD-SPEC-2026-08.md#L6595-L6600) · August requirement — Include club, squad, academy, training and scouting views in Sports Empire.
  - [ ] [L6601-6606](MASTER-BUILD-SPEC-2026-08.md#L6601-L6606) · August requirement — Connect facilities, finances, sponsors, packs, matches and world views.
  - [ ] [L6608](MASTER-BUILD-SPEC-2026-08.md#L6608) · August requirement — Check elapsed idle time against server records to prevent client clock changes from increasing income.
- [ ] [D117 · Sports Empire economy](MASTER-BUILD-SPEC-2026-08.md#L6612-L6631)
  - [ ] [L6614-6619](MASTER-BUILD-SPEC-2026-08.md#L6614-L6619) · August requirement — Track match, sponsorship, facility, quest and achievement income.
  - [ ] [L6621-6628](MASTER-BUILD-SPEC-2026-08.md#L6621-L6628) · August requirement — Track spending on upgrades, training, scouting, packs and cosmetics. Test progression limits against long-run exponential growth.
- [ ] [D118 · User customization (avatar)](MASTER-BUILD-SPEC-2026-08.md#L6632-L6647)
  - [ ] [L6634-6639][r92] · X013.3 / X013.4 — Customize face, hair, beard, skin tone and eyes.
  - [ ] [L6640-6644][r94] · X013.6 — Add clothing, accessories and colors. Keep avatar identity distinct from real athletes.
- [ ] [D119 · Animated profile](MASTER-BUILD-SPEC-2026-08.md#L6648-L6660)
  - [ ] [L6650-6657][r485] · D83.3 — Include options for breathing, blinks, expressions, celebrations and sport poses. Honor reduced motion.
- [ ] [D120 · Profile cosmetics](MASTER-BUILD-SPEC-2026-08.md#L6661-L6673)
  - [ ] [L6663-6670][r769] · X090.8 — Earn profile banners, frames, titles, badges and backgrounds through play.
- [ ] [D121 · Sharing](MASTER-BUILD-SPEC-2026-08.md#L6674-L6684)
  - [ ] [L6676-6681][r670] · D75.6 — Offer short text, result card and a link for every result. Open the correct result or challenge without private data.
- [ ] [D122 · Invite flow](MASTER-BUILD-SPEC-2026-08.md#L6685-L6698)
  - [ ] [L6687-6695][r705] · D80.5 — Preserve the invitation to beat a score, the landing result, challenge, playthrough, recipient result and return challenge.
- [ ] [D123 · Friend leaderboard](MASTER-BUILD-SPEC-2026-08.md#L6699-L6714)
  - [ ] [L6701-6705](MASTER-BUILD-SPEC-2026-08.md#L6701-L6705) · August requirement — Filter the friends leaderboard by day, week, season and game.
  - [ ] [L6707-6711](MASTER-BUILD-SPEC-2026-08.md#L6707-L6711) · August requirement — Show avatar, safe username, score and change of rank for friends.
- [ ] [D124 · Platform search](MASTER-BUILD-SPEC-2026-08.md#L6715-L6727)
  - [ ] [L6717-6724][r457] · D02.1 / X002.1 — Search games, sports, players, teams and leagues without leaking internal admin data.
- [ ] [D125 · Sport search](MASTER-BUILD-SPEC-2026-08.md#L6728-L6738)
  - [ ] [L6730-6732][r458] · D02.1 — Look up NBA and find its games, teams, players and news.
  - [ ] [L6734-6735][r465] · D05.6 — Look up Barcelona and find its club page, games, owned saves and history. Exclude other users’ saves.
- [ ] [D126 · Notification preferences](MASTER-BUILD-SPEC-2026-08.md#L6739-L6756)
  - [ ] [L6741-6748][r564] · D32.6 — Support notification preferences for daily games, streaks, challenges, saves, transfers, careers and friends.
  - [ ] [L6750-6753](MASTER-BUILD-SPEC-2026-08.md#L6750-L6753) · August requirement — Keep in-app notices, supported push channels and compliant opt-in email separate.
- [ ] [D127 · Legal/safety checkpoints](MASTER-BUILD-SPEC-2026-08.md#L6757-L6771)
  - [ ] [L6759-6762](MASTER-BUILD-SPEC-2026-08.md#L6759-L6762) · August requirement — Review current privacy and terms pages, including consent behavior where applicable, before launch.
  - [ ] [L6763-6766][r806] · X115.5 / X115.8 — Check usage rights, ad placement, moderation and data retention before launch.
  - [ ] [L6768](MASTER-BUILD-SPEC-2026-08.md#L6768) · August requirement — Keep the professional legal review for material commercial growth as an owner decision.
- [ ] [D128 · Rights-aware asset pipeline](MASTER-BUILD-SPEC-2026-08.md#L6772-L6784)
  - [ ] [L6774-6779](MASTER-BUILD-SPEC-2026-08.md#L6774-L6779) · August requirement — For each asset record its origin, permission, allowed usage, required attribution and any expiry.
  - [ ] [L6781](MASTER-BUILD-SPEC-2026-08.md#L6781) · August requirement — Reject athlete portraits taken from image searches without documented rights.
- [ ] [D129 · Brand safety](MASTER-BUILD-SPEC-2026-08.md#L6785-L6797)
  - [ ] [L6787-6792](MASTER-BUILD-SPEC-2026-08.md#L6787-L6792) · August requirement — Check real athletes for invented headlines, quotes, allegations, commercial endorsements and political statements.
  - [ ] [L6793-6794](MASTER-BUILD-SPEC-2026-08.md#L6793-L6794) · August requirement — Exclude sexualized depictions of athletes and gambling promotions.
- [ ] [D130 · Safer real-person game design](MASTER-BUILD-SPEC-2026-08.md#L6798-L6807)
  - [ ] [L6800](MASTER-BUILD-SPEC-2026-08.md#L6800) · August requirement — For knowledge games verify the statistics and career facts used in clues and confirm permitted use.
  - [ ] [L6802-6804](MASTER-BUILD-SPEC-2026-08.md#L6802-L6804) · August requirement — Label generated scenarios and keep invented actions or quotations separate from real people.
- [ ] [D131 · Game design scorecard](MASTER-BUILD-SPEC-2026-08.md#L6808-L6827)
  - [ ] [L6810-6815](MASTER-BUILD-SPEC-2026-08.md#L6810-L6815) · August requirement — Rate play enjoyment, clarity, depth, replay value and data accuracy separately on the five-point scorecard.
  - [ ] [L6816-6821](MASTER-BUILD-SPEC-2026-08.md#L6816-L6821) · August requirement — Score performance, mobile use, accessibility, social potential, search value and compatibility with monetization.
  - [ ] [L6823-6824](MASTER-BUILD-SPEC-2026-08.md#L6823-L6824) · August requirement — Score each category from one to five. Flag critical scores below the release threshold. Retain the explicit experimental exception.
- [ ] [D132 · Feature review](MASTER-BUILD-SPEC-2026-08.md#L6828-L6840)
  - [ ] [L6830-6835](MASTER-BUILD-SPEC-2026-08.md#L6830-L6835) · August requirement — For each feature record user value, implementation complexity, benefits for other games, risks and priority.
  - [ ] [L6837](MASTER-BUILD-SPEC-2026-08.md#L6837) · August requirement — Give priority to reusable infrastructure that offers strong player value.
- [ ] [D133 · Bug priority](MASTER-BUILD-SPEC-2026-08.md#L6841-L6865)
  - [ ] [L6843-6848](MASTER-BUILD-SPEC-2026-08.md#L6843-L6848) · August requirement — Classify corruption, lost saves, security issues, globally incorrect results and any future payment failure as P0.
  - [ ] [L6850-6854](MASTER-BUILD-SPEC-2026-08.md#L6850-L6854) · August requirement — Use P1 for a broken major game or leaderboard and incorrect ticker or competition results.
  - [ ] [L6856-6859](MASTER-BUILD-SPEC-2026-08.md#L6856-L6859) · August requirement — Use P2 for isolated game, visual and minor scoring defects.
  - [ ] [L6861-6862](MASTER-BUILD-SPEC-2026-08.md#L6861-L6862) · August requirement — Track polish as P3 and keep it distinct from functional defects.
- [ ] [D134 · QA test matrix for games](MASTER-BUILD-SPEC-2026-08.md#L6866-L6887)
  - [ ] [L6868-6875][r57] · X001.2 / D01.1 — For every game compare new and returning visits, guests and accounts, phones and desktops, including a slow connection.
  - [ ] [L6876-6879][r58] · D01.1 / D77.5 — Verify refresh, tab closure, repeated input and browser Back during play and after scoring.
  - [ ] [L6880-6884](MASTER-BUILD-SPEC-2026-08.md#L6880-L6884) · August requirement — Check invalid, maximum and empty inputs, an unusual valid answer and an unavailable data source.
- [ ] [D135 · QA test matrix for simulations](MASTER-BUILD-SPEC-2026-08.md#L6888-L6911)
  - [ ] [L6890-6895][r59] · D01.1 / D08.5 / D46.6 — For each simulation create and load a save, advance a day, a week and a season, and reopen the result.
  - [ ] [L6896-6900][r133] · D08.4 / D46.5 / D14.4 / D46.3 — Test open and closed windows, an expiring contract, an injury and a retirement in the same career.
  - [ ] [L6901-6903][r420] · D43.4 / D47.5 / D47.6 — Verify promotion, relegation and cup advancement with the final table and next competition.
  - [ ] [L6904-6908][r70] · X102.1 / D84.4 — Test a user dismissal, a staff firing, financial deficit, negative budget and recovery of damaged state.
- [ ] [D136 · QA test matrix for historical modes](MASTER-BUILD-SPEC-2026-08.md#L6912-L6930)
  - [ ] [L6914-6918][r276] · D03.1 — Sample the 2000s, 2010s, 2020s and current starts separately.
  - [ ] [L6920-6927][r277] · D03.1 / X113.7 — Verify clubs, rosters, rules, competition, managers, transfer context and schedule in each tested edition.
- [ ] [D137 · QA test matrix for leaderboards](MASTER-BUILD-SPEC-2026-08.md#L6931-L6946)
  - [ ] [L6933-6939][r751] · D77.1 — Check leaderboard ties, equal scores, duplicate submissions, replays, midnight and time zones.
  - [ ] [L6940-6943][r802] · X115.4 — Exercise invalid scores and blocked, renamed and deleted accounts.
- [ ] [D138 · QA test matrix for ticker](MASTER-BUILD-SPEC-2026-08.md#L6947-L6962)
  - [ ] [L6949-6955](MASTER-BUILD-SPEC-2026-08.md#L6949-L6955) · August requirement — Check upcoming, live, halftime, final, postponed and cancelled events in the ticker.
  - [ ] [L6956-6959](MASTER-BUILD-SPEC-2026-08.md#L6956-L6959) · August requirement — Test overtime, extra time, delayed updates and a provider outage.
- [ ] [D139 · QA test matrix for ads](MASTER-BUILD-SPEC-2026-08.md#L6963-L6980)
  - [ ] [L6965-6971](MASTER-BUILD-SPEC-2026-08.md#L6965-L6971) · August requirement — Test loaded, empty and slow ad slots during play and on results screens, including mobile.
  - [ ] [L6973-6977](MASTER-BUILD-SPEC-2026-08.md#L6973-L6977) · August requirement — Check for overlap, accidental click paths, ad styling that resembles a game control and pop-ups that block gameplay.
- [ ] [D140 · QA test matrix for SEO](MASTER-BUILD-SPEC-2026-08.md#L6981-L6996)
  - [ ] [L6983-6989](MASTER-BUILD-SPEC-2026-08.md#L6983-L6989) · August requirement — For every indexable route validate the title, description, H1, canonical, robots directive and sitemap.
  - [ ] [L6990-6993](MASTER-BUILD-SPEC-2026-08.md#L6990-L6993) · August requirement — Audit internal links, rendered content and duplicate pages.
- [ ] [D141 · Release notes](MASTER-BUILD-SPEC-2026-08.md#L6997-L7009)
  - [ ] [L6999-7004](MASTER-BUILD-SPEC-2026-08.md#L6999-L7004) · August requirement — Record each meaningful release with the games affected, product and data changes, fixes and known issues.
  - [ ] [L7006](MASTER-BUILD-SPEC-2026-08.md#L7006) · August requirement — Organize the public What’s New page into readable release notes.
- [ ] [D142 · Owner admin dashboard, daily view](MASTER-BUILD-SPEC-2026-08.md#L7010-L7024)
  - [ ] [L7012-7017](MASTER-BUILD-SPEC-2026-08.md#L7012-L7017) · August requirement — Show daily site health, active users, games played, live events and error rate.
  - [ ] [L7018][r37] · X116.5 — Reconcile daily report counts with the queue for the same date and filters.
  - [ ] [L7019-7021](MASTER-BUILD-SPEC-2026-08.md#L7019-L7021) · August requirement — Show daily freshness, save errors and leaderboard anomalies. Link each count to the evidence behind it.
- [ ] [D143 · Owner dashboard, game view](MASTER-BUILD-SPEC-2026-08.md#L7025-L7039)
  - [ ] [L7027-7033](MASTER-BUILD-SPEC-2026-08.md#L7027-L7033) · August requirement — For each game, show starts, finishes, completion rate, mean duration, share rate and error rate.
  - [ ] [L7034-7035][r29] · X116.3 — Reconcile per-game counts and most frequent reason, including footer submissions.
  - [ ] [L7036](MASTER-BUILD-SPEC-2026-08.md#L7036) · August requirement — Show data freshness for each game independently of sport totals.
- [ ] [D144 · Owner dashboard, data view](MASTER-BUILD-SPEC-2026-08.md#L7040-L7051)
  - [ ] [L7042-7048](MASTER-BUILD-SPEC-2026-08.md#L7042-L7048) · August requirement — Track daily imports, failures, conflicts, stale data and invalid rows, plus the last successful update by sport.
- [ ] [D145 · Owner dashboard, monetization view](MASTER-BUILD-SPEC-2026-08.md#L7052-L7065)
  - [ ] [L7054-7060](MASTER-BUILD-SPEC-2026-08.md#L7054-L7060) · August requirement — Where available, show impressions, page RPM, session RPM, revenue, ad viewability and ad errors to owners.
  - [ ] [L7062](MASTER-BUILD-SPEC-2026-08.md#L7062) · August requirement — Verify access controls for sensitive ad data at both the interface and data source.
- [ ] [D146 · Fix the root shared component](MASTER-BUILD-SPEC-2026-08.md#L7066-L7077)
  - [ ] [L7068-7074](MASTER-BUILD-SPEC-2026-08.md#L7068-L7074) · August requirement — Resolve a shared defect at its source, add a regression test and check sibling games. Include incorrect country flags as a test case.
- [ ] [D147 · No fake depth](MASTER-BUILD-SPEC-2026-08.md#L7078-L7091)
  - [ ] [L7080-7088](MASTER-BUILD-SPEC-2026-08.md#L7080-L7088) · August requirement — Trace menus, attributes, buttons, simulations, negotiations and statistics to a working consequence or a clear cosmetic label.
- [ ] [D148 · Explain consequences](MASTER-BUILD-SPEC-2026-08.md#L7092-L7105)
  - [ ] [L7094-7102][r304] · D27.2 — Explain which action changed morale, finances, tactics, board opinion, fan sentiment or reputation.
- [ ] [D149 · Player agency](MASTER-BUILD-SPEC-2026-08.md#L7106-L7116)
  - [ ] [L7108-7113][r699] · D80.1 / D80.2 — Where practical, test multiple viable strategies and solutions for each management mode.
- [ ] [D150 · Fail for a reason](MASTER-BUILD-SPEC-2026-08.md#L7117-L7131)
  - [ ] [L7119-7128](MASTER-BUILD-SPEC-2026-08.md#L7119-L7128) · August requirement — State why a deal failed. Distinguish valuation, interest, available funds, promised role and club refusal.
- [ ] [D151 · Difficulty rule](MASTER-BUILD-SPEC-2026-08.md#L7132-L7145)
  - [ ] [L7134-7142][r285] · D03.3 / X001.5 — Vary uncertainty, opponent intelligence, time, budget, injuries and simulation volatility. A lower score multiplier alone is insufficient.
- [ ] [D152 · Never punish refresh](MASTER-BUILD-SPEC-2026-08.md#L7146-L7155)
  - [ ] [L7148-7152][r60] · D01.1 / D77.1 / D77.5 — Refresh must preserve the save, dated puzzle and account. Verify that no result is counted again.
- [ ] [D153 · Server time](MASTER-BUILD-SPEC-2026-08.md#L7156-L7166)
  - [ ] [L7158-7163](MASTER-BUILD-SPEC-2026-08.md#L7158-L7163) · August requirement — Use server UTC for daily resets, transfer windows, auctions, room timers and idle rewards.
- [ ] [D154 · Mobile first for games](MASTER-BUILD-SPEC-2026-08.md#L7167-L7177)
  - [ ] [L7169-7174][r497] · D83.6 / X011.6 — Test touch early, enlarge hit targets, remove hover dependency, respect safe areas and prevent unintended scrolling during gestures.
- [ ] [D155 · Accessibility first](MASTER-BUILD-SPEC-2026-08.md#L7178-L7183)
  - [ ] [L7180][r486] · D83.3 / D83.4 / D83.5 — Test accessibility during component development, including reduced motion, contrast and text size.
- [ ] [D156 · Test happy and weird paths](MASTER-BUILD-SPEC-2026-08.md#L7184-L7196)
  - [ ] [L7186-7190][r508] · X012.2 — Check the ordinary path, missing data, duplicate clicks and leaving during every action.
  - [ ] [L7191-7193][r61] · D01.1 / D46.6 — Return after an interruption, a new season and a change to the underlying data source.
- [ ] [D157 · First milestone: platform shell](MASTER-BUILD-SPEC-2026-08.md#L7197-L7217)
  - [ ] [L7199-7207][r723] · D79.6 — Verify the shared header, ticker, footer, account, profile, leaderboard and achievement system.
  - [ ] [L7208-7214][r21] · X116.1 / X116.4 — Include reports, registry, data checks, analytics and search optimization. Verify the shared platform independently of new games.
- [ ] [D158 · Second milestone: Club Manager](MASTER-BUILD-SPEC-2026-08.md#L7218-L7236)
  - [ ] [L7220-7226][r392] · D34.6 — Check Club Manager players and clubs, historical saves, transfers and contracts.
  - [ ] [L7227-7233][r243] · D27.3 / D28.1 / D40.3 — Check staff, board, finances, competitions, tactics, match centre and save round trips.
- [ ] [D159 · Third milestone: Soccer Career](MASTER-BUILD-SPEC-2026-08.md#L7237-L7242)
  - [ ] [L7239](MASTER-BUILD-SPEC-2026-08.md#L7239) · August requirement — Retain the separate Soccer Career overhaul and follow the current priority order.
- [ ] [D160 · Fourth milestone: shared engines](MASTER-BUILD-SPEC-2026-08.md#L7243-L7248)
  - [ ] [L7245](MASTER-BUILD-SPEC-2026-08.md#L7245) · August requirement — Share the underlying Conquest, draft, card and interactive arcade systems.
- [ ] [D161 · Fifth milestone: expansion](MASTER-BUILD-SPEC-2026-08.md#L7249-L7260)
  - [ ] [L7251-7257](MASTER-BUILD-SPEC-2026-08.md#L7251-L7257) · August requirement — Keep WNBA, further sports, multiplayer, Sports Empire, tower defense and Sports Party in the expansion milestone.
- [ ] [D162 · Sixth milestone: personalization and social](MASTER-BUILD-SPEC-2026-08.md#L7261-L7271)
  - [ ] [L7263-7268][r706] · D82.1 / D80.5 — Include friends, challenges, private leagues, seasonal events and a Hall of Fame in personalization and social work.
- [ ] [D163 · Final product quality gate](MASTER-BUILD-SPEC-2026-08.md#L7272-L7291)
  - [ ] [L7274-7278](MASTER-BUILD-SPEC-2026-08.md#L7274-L7278) · August requirement — Verify data accuracy, reliable saves, fair leaderboards and ticker reliability before platform sign-off.
  - [ ] [L7279-7283][r22] · X116.1 — Check help, reports and scoring in every active game, flagship depth, mobile usability, useful search pages and ad placement clear of play.
  - [ ] [L7284-7286][r38] · X115.7 / X116.5 — Verify moderation, administrator actions and operational monitoring.
  - [ ] [L7290](MASTER-BUILD-SPEC-2026-08.md#L7290) · August requirement — Retain separate portfolio reviews for potential reworks, ongoing support and new games.
- [ ] [E1 · Games to retire/rework](MASTER-BUILD-SPEC-2026-08.md#L7292-L7303)
  - [ ] [L7293-7297](MASTER-BUILD-SPEC-2026-08.md#L7293-L7297) · August requirement — Evaluate Overrated or Underrated, Tier List, Billion Dollar Game, Rebuild and Stadium Tycoon for rework. Preserve live games and saves during review.
  - [ ] [L7298-7302](MASTER-BUILD-SPEC-2026-08.md#L7298-L7302) · August requirement — Review Wonderkid Factory, Banker’s Offer, Player Stock Market, Fantasy Draft and Sign the Player for rework.
- [ ] [E2 · Games to maintain/expand](MASTER-BUILD-SPEC-2026-08.md#L7304-L7318)
  - [ ] [L7305-7308][r679] · X109.4 / X109.8 / X108.6 — Retain and improve Soccer Grid, Connect 4, Connections and Footle.
  - [ ] [L7309-7313][r677] · X108.2 — Maintain Career Quiz, Higher or Lower, Transfer Path, World XI and Missing XI.
  - [ ] [L7314-7317][r662] · D73.3 / X107.8 — Retain Player Bingo, Clue Auction, Alphabet Sprint and Rarity.
- [ ] [E3 · New flagship candidates](MASTER-BUILD-SPEC-2026-08.md#L7319-L7331)
  - [ ] [L7320-7324][r654] · D73.1 / D76.1 — Preserve the candidates NBA Stat Line, Soccer Conquest, Universal Draft, Sports Bingo and Search & Discard.
  - [ ] [L7325-7328](MASTER-BUILD-SPEC-2026-08.md#L7325-L7328) · August requirement — Retain Interactive Soccer, Sports Empire, tower defense and Sports Party as flagship candidates.
- [ ] [F · NBA Stat Line detailed spec](MASTER-BUILD-SPEC-2026-08.md#L7332-L7377)
  - [ ] [L7334-7342](MASTER-BUILD-SPEC-2026-08.md#L7334-L7342) · August requirement — Test NBA knowledge through Game Finder. Identify the player, opponent and, when required, the game or date from the line.
  - [ ] [L7344-7348](MASTER-BUILD-SPEC-2026-08.md#L7344-L7348) · August requirement — Match the player and season in Season Finder. In the aggregation mode combine five player-seasons to approximate a target.
  - [ ] [L7350-7354](MASTER-BUILD-SPEC-2026-08.md#L7350-L7354) · August requirement — Compare two users on proximity to one statistical profile. Restrict the historical pool to the chosen era.
  - [ ] [L7356-7368](MASTER-BUILD-SPEC-2026-08.md#L7356-L7368) · August requirement — Weight points, rebounds, assists, steals, blocks, field goal percentage, three-point percentage and free throw percentage separately by mode.
  - [ ] [L7370-7374](MASTER-BUILD-SPEC-2026-08.md#L7370-L7374) · August requirement — Show overall similarity, a bar for each component, exactness and rank.
- [ ] [G · Universal position compatibility matrix](MASTER-BUILD-SPEC-2026-08.md#L7378-L7414)
  - [ ] [L7380-7388][r367] · D23.1 — Use sport-specific eligibility. In soccer reserve goalkeeper for keepers and allow RWB or CB at RB only under permissive rules.
  - [ ] [L7390-7397][r368] · D23.1 — Preserve the source options for RWB with RB, RM and RW, CB with DM and LB with LWB and LM. Test permissive placement separately.
  - [ ] [L7399-7406](MASTER-BUILD-SPEC-2026-08.md#L7399-L7406) · August requirement — Retain DM and AM for CM. Require player evidence for right-wing alternatives RM, RF or CF and left-wing alternatives LM, LF or CF.
  - [ ] [L7408-7411](MASTER-BUILD-SPEC-2026-08.md#L7408-L7411) · August requirement — Include CF at striker and require verified historical usage for every strict placement.
- [ ] [H · Player search/selection rule](MASTER-BUILD-SPEC-2026-08.md#L7415-L7434)
  - [ ] [L7417-7422][r525] · X005.1 — Put exact names first. Show current team, primary position, flag and active status.
  - [ ] [L7424-7431][r528] · X005.2 — Combine era, sport, club, league and position filters. Keep Premier League players out of a La Liga list unless cross-league history applies.
- [ ] [I · Game result screen standard](MASTER-BUILD-SPEC-2026-08.md#L7435-L7457)
  - [ ] [L7437-7443][r715] · D79.2 — Show a result headline, score, percentile or rank, experience, streak and earned badges.
  - [ ] [L7444-7447][r23] · D75.6 / X116.1 — Offer sharing, replay, a related game and reporting from each result.
  - [ ] [L7449-7454][r216] · X034.6 — Include a season recap, trophies, finances, manager or player development and a path to next season in long simulations.
- [ ] [J · Social result copy](MASTER-BUILD-SPEC-2026-08.md#L7458-L7480)
  - [ ] [L7460-7465](MASTER-BUILD-SPEC-2026-08.md#L7460-L7465) · August requirement — Retain the NBA Stat Line sharing example with 94 percent similarity, top six percent and a challenge.
  - [ ] [L7467-7470](MASTER-BUILD-SPEC-2026-08.md#L7467-L7470) · August requirement — Retain the Soccer Grid example with a complete board, rarity of 31 and a 42-game streak.
  - [ ] [L7472-7477](MASTER-BUILD-SPEC-2026-08.md#L7472-L7477) · August requirement — Preserve season six and both titles in the Club Manager sharing example. Exclude private financial and account data.
- [ ] [K · Implementation order by reusability](MASTER-BUILD-SPEC-2026-08.md#L7481-L7496)
  - [ ] [L7483-7493](MASTER-BUILD-SPEC-2026-08.md#L7483-L7493) · August requirement — Retain the reuse sequence across data, identity, results, saves, competitions, simulation, presentation, social features, economy and experimental games.
- [ ] [L · Claude Code operating instructions](MASTER-BUILD-SPEC-2026-08.md#L7497-L7537)
  - [ ] [L7499-7506](MASTER-BUILD-SPEC-2026-08.md#L7499-L7506) · August requirement — Review the repository, dependencies, shared components and baseline checks before changes.
  - [ ] [L7508-7515](MASTER-BUILD-SPEC-2026-08.md#L7508-L7515) · August requirement — Keep changes reversible, preserve routes, reuse components and update tests, types, schema and data checks.
  - [ ] [L7517-7525](MASTER-BUILD-SPEC-2026-08.md#L7517-L7525) · August requirement — Review tests, production build, static checks, pages, phones, migrations, analytics and metadata after changes.
  - [ ] [L7527-7534](MASTER-BUILD-SPEC-2026-08.md#L7527-L7534) · August requirement — Record implementation, test evidence, limitations and next work. Keep interface-only work open.
- [ ] [M · AI coding agent rules](MASTER-BUILD-SPEC-2026-08.md#L7538-L7562)
  - [ ] [L7540-7544](MASTER-BUILD-SPEC-2026-08.md#L7540-L7544) · August requirement — Verify APIs, packages, manifest and lockfile. Reuse framework conventions and providers.
  - [ ] [L7545-7549](MASTER-BUILD-SPEC-2026-08.md#L7545-L7549) · August requirement — Keep one authentication system, justify database changes, reuse layout and entity schemas and verify replacements before removing live code.
  - [ ] [L7550-7554](MASTER-BUILD-SPEC-2026-08.md#L7550-L7554) · August requirement — Keep schedules and historical formats data-driven. Check scores on the server and keep secrets out of client code and public output.
  - [ ] [L7555-7559](MASTER-BUILD-SPEC-2026-08.md#L7555-L7559) · August requirement — Verify image rights, quote authenticity, absence of cash wagering, edge cases and reuse before release.
- [ ] [N · Do-not-ship list](MASTER-BUILD-SPEC-2026-08.md#L7563-L7588)
  - [ ] [L7565-7571](MASTER-BUILD-SPEC-2026-08.md#L7565-L7571) · August requirement — Reject wrong positions, missing ages shown as zero, present-day teams in past seasons, incorrect tables, crossed cup views and broken brackets.
  - [ ] [L7572-7578][r24] · X116.1 — Block misleading ticker data, unstable or duplicate scoring, duplicate footers, missing help or reports and dead controls.
  - [ ] [L7579-7585](MASTER-BUILD-SPEC-2026-08.md#L7579-L7585) · August requirement — Block invented live results or quotes, unmoderated usernames, unlicensed images, ads covering controls, wagering and empty search pages.
- [ ] [O · Success definition](MASTER-BUILD-SPEC-2026-08.md#L7589-L7624)
  - [ ] [L7591-7599][r459] · D02.1 — Check first-session comprehension, a clear daily activity on return, finding a sport within seconds and dozens of meaningful trivia games.
  - [ ] [L7601-7607][r707] · D80.5 — Check long sessions in a save, direct friend challenges, persistent identity and timely real-world sport coverage.
  - [ ] [L7609-7615](MASTER-BUILD-SPEC-2026-08.md#L7609-L7615) · August requirement — Measure speed, accuracy, simulation depth, interface quality and confidence in the data.
  - [ ] [L7617-7621](MASTER-BUILD-SPEC-2026-08.md#L7617-L7621) · August requirement — Verify consistent navigation and identity across games and revenue placements that preserve play.
- [ ] [P · Owner's feature translation matrix](MASTER-BUILD-SPEC-2026-08.md#L7625-L7660)
  - [ ] [L7627-7632][r93] · X013.3 — Map the live ticker, generated and moderated usernames, profile animation and flags to shared services.
  - [ ] [L7633-7638][r299] · X113.7 / D81.1 / D27.1 / D67.6 — Retain original management and live information design, versioned eras, sandbox settings, staff and separate board, fan and player sentiment.
  - [ ] [L7639-7643][r162] · D28.5 / D34.1 / D34.6 / D40.3 / D17.2 — Connect the finance ledger, multistage signings, match events, interactive drills and life decisions to game systems.
  - [ ] [L7644-7648][r655] · D73.1 / D76.1 — Reuse career and manager logic across sports. Keep WNBA rules, territory maps, constrained pack bingo and Search & Discard selection distinct.
  - [ ] [L7649-7654](MASTER-BUILD-SPEC-2026-08.md#L7649-L7654) · August requirement — Retain idle progress, hero and tower play, party mini-games, search landing pages, ad placement and review of rights and moderation.
  - [ ] [L7655-7657](MASTER-BUILD-SPEC-2026-08.md#L7655-L7657) · August requirement — Check puzzle generation against verified answers, enforce rules with real consequences and run acceptance tests.
- [ ] [Q · Final build commandment](MASTER-BUILD-SPEC-2026-08.md#L7661-L7690)
  - [ ] [L7663-7669](MASTER-BUILD-SPEC-2026-08.md#L7663-L7669) · August requirement — Require accurate behavior, core stability and real data. Prefer one reusable engine for repeated requirements.
  - [ ] [L7671-7675][r71] · D84.4 / D80.6 — Preserve long sessions, fair competitive results and clear separation of advertising from controls.
  - [ ] [L7677-7683][r487] · D83.3 — Animate meaningful moments selectively. Retain historical facts and identify delayed feeds.
  - [ ] [L7685-7689][r25] · X116.1 / X116.4 / X116.7 — Ensure administrators can find and act on errors. Assess quality, depth, return play and trust together.

[r1]: roadmap/december-index.txt#L28
[r2]: roadmap/december-index.txt#L29
[r3]: MASTER-BUILD-SPEC-2026-08.md#L6841
[r4]: MASTER-BUILD-SPEC-2026-08.md#L24-L27
[r5]: MASTER-BUILD-SPEC-2026-08.md#L194-L200
[r6]: MASTER-BUILD-SPEC-2026-08.md#L509-L516
[r7]: MASTER-BUILD-SPEC-2026-08.md#L775-L776
[r8]: MASTER-BUILD-SPEC-2026-08.md#L819
[r9]: MASTER-BUILD-SPEC-2026-08.md#L840-L849
[r10]: MASTER-BUILD-SPEC-2026-08.md#L862
[r11]: MASTER-BUILD-SPEC-2026-08.md#L877-L883
[r12]: MASTER-BUILD-SPEC-2026-08.md#L2699-L2702
[r13]: MASTER-BUILD-SPEC-2026-08.md#L3005
[r14]: MASTER-BUILD-SPEC-2026-08.md#L3839-L3843
[r15]: MASTER-BUILD-SPEC-2026-08.md#L3885-L3892
[r16]: MASTER-BUILD-SPEC-2026-08.md#L3967-L3972
[r17]: MASTER-BUILD-SPEC-2026-08.md#L4297-L4303
[r18]: MASTER-BUILD-SPEC-2026-08.md#L4326-L4329
[r19]: MASTER-BUILD-SPEC-2026-08.md#L4716-L4720
[r20]: MASTER-BUILD-SPEC-2026-08.md#L4900-L4904
[r21]: MASTER-BUILD-SPEC-2026-08.md#L7208-L7214
[r22]: MASTER-BUILD-SPEC-2026-08.md#L7279-L7283
[r23]: MASTER-BUILD-SPEC-2026-08.md#L7444-L7447
[r24]: MASTER-BUILD-SPEC-2026-08.md#L7572-L7578
[r25]: MASTER-BUILD-SPEC-2026-08.md#L7685-L7689
[r26]: MASTER-BUILD-SPEC-2026-08.md#L4387-L4395
[r27]: MASTER-BUILD-SPEC-2026-08.md#L821-L836
[r28]: MASTER-BUILD-SPEC-2026-08.md#L860
[r29]: MASTER-BUILD-SPEC-2026-08.md#L7034-L7035
[r30]: MASTER-BUILD-SPEC-2026-08.md#L838
[r31]: MASTER-BUILD-SPEC-2026-08.md#L851-L855
[r32]: MASTER-BUILD-SPEC-2026-08.md#L3228-L3229
[r33]: MASTER-BUILD-SPEC-2026-08.md#L3247-L3254
[r34]: MASTER-BUILD-SPEC-2026-08.md#L3256-L3260
[r35]: MASTER-BUILD-SPEC-2026-08.md#L3262-L3267
[r36]: MASTER-BUILD-SPEC-2026-08.md#L4580-L4582
[r37]: MASTER-BUILD-SPEC-2026-08.md#L7018
[r38]: MASTER-BUILD-SPEC-2026-08.md#L7284-L7286
[r39]: MASTER-BUILD-SPEC-2026-08.md#L856-L859
[r40]: MASTER-BUILD-SPEC-2026-08.md#L3815-L3821
[r41]: MASTER-BUILD-SPEC-2026-08.md#L4556-L4563
[r42]: roadmap/december-index.txt#L3
[r43]: roadmap/december-index.txt#L6
[r44]: MASTER-BUILD-SPEC-2026-08.md#L4567
[r45]: MASTER-BUILD-SPEC-2026-08.md#L7146
[r46]: roadmap/december-index.txt#L37
[r47]: MASTER-BUILD-SPEC-2026-08.md#L67-L68
[r48]: MASTER-BUILD-SPEC-2026-08.md#L101-L105
[r49]: MASTER-BUILD-SPEC-2026-08.md#L541-L542
[r50]: MASTER-BUILD-SPEC-2026-08.md#L3717-L3718
[r51]: MASTER-BUILD-SPEC-2026-08.md#L3720-L3726
[r52]: MASTER-BUILD-SPEC-2026-08.md#L4149-L4157
[r53]: MASTER-BUILD-SPEC-2026-08.md#L4236-L4240
[r54]: MASTER-BUILD-SPEC-2026-08.md#L4304-L4307
[r55]: MASTER-BUILD-SPEC-2026-08.md#L4320-L4325
[r56]: MASTER-BUILD-SPEC-2026-08.md#L5681-L5684
[r57]: MASTER-BUILD-SPEC-2026-08.md#L6868-L6875
[r58]: MASTER-BUILD-SPEC-2026-08.md#L6876-L6879
[r59]: MASTER-BUILD-SPEC-2026-08.md#L6890-L6895
[r60]: MASTER-BUILD-SPEC-2026-08.md#L7148-L7152
[r61]: MASTER-BUILD-SPEC-2026-08.md#L7191-L7193
[r62]: MASTER-BUILD-SPEC-2026-08.md#L3368-L3371
[r63]: MASTER-BUILD-SPEC-2026-08.md#L5672-L5676
[r64]: MASTER-BUILD-SPEC-2026-08.md#L5685-L5688
[r65]: roadmap/december-index.txt#L41
[r66]: MASTER-BUILD-SPEC-2026-08.md#L5677-L5679
[r67]: roadmap/december-index.txt#L620
[r68]: MASTER-BUILD-SPEC-2026-08.md#L5694-L5699
[r69]: MASTER-BUILD-SPEC-2026-08.md#L5701
[r70]: MASTER-BUILD-SPEC-2026-08.md#L6904-L6908
[r71]: MASTER-BUILD-SPEC-2026-08.md#L7671-L7675
[r72]: MASTER-BUILD-SPEC-2026-08.md#L3377-L3380
[r73]: MASTER-BUILD-SPEC-2026-08.md#L3315-L3320
[r74]: MASTER-BUILD-SPEC-2026-08.md#L3372-L3375
[r75]: MASTER-BUILD-SPEC-2026-08.md#L3981-L3986
[r76]: MASTER-BUILD-SPEC-2026-08.md#L4031-L4035
[r77]: MASTER-BUILD-SPEC-2026-08.md#L4508-L4517
[r78]: MASTER-BUILD-SPEC-2026-08.md#L4707-L4715
[r79]: MASTER-BUILD-SPEC-2026-08.md#L4727-L4731
[r80]: MASTER-BUILD-SPEC-2026-08.md#L646-L655
[r81]: MASTER-BUILD-SPEC-2026-08.md#L4414-L4418
[r82]: MASTER-BUILD-SPEC-2026-08.md#L4780
[r83]: roadmap/december-index.txt#L7
[r84]: roadmap/december-index.txt#L11
[r85]: roadmap/december-index.txt#L19
[r86]: MASTER-BUILD-SPEC-2026-08.md#L1662
[r87]: MASTER-BUILD-SPEC-2026-08.md#L3191
[r88]: MASTER-BUILD-SPEC-2026-08.md#L1667-L1671
[r89]: MASTER-BUILD-SPEC-2026-08.md#L1673-L1675
[r90]: MASTER-BUILD-SPEC-2026-08.md#L121-L126
[r91]: MASTER-BUILD-SPEC-2026-08.md#L168-L176
[r92]: MASTER-BUILD-SPEC-2026-08.md#L6634-L6639
[r93]: MASTER-BUILD-SPEC-2026-08.md#L7627-L7632
[r94]: MASTER-BUILD-SPEC-2026-08.md#L6640-L6644
[r95]: MASTER-BUILD-SPEC-2026-08.md#L6164-L6165
[r96]: roadmap/december-index.txt#L8
[r97]: MASTER-BUILD-SPEC-2026-08.md#L1679
[r98]: MASTER-BUILD-SPEC-2026-08.md#L2979
[r99]: MASTER-BUILD-SPEC-2026-08.md#L5286
[r100]: MASTER-BUILD-SPEC-2026-08.md#L5868
[r101]: MASTER-BUILD-SPEC-2026-08.md#L6047
[r102]: roadmap/december-index.txt#L113
[r103]: MASTER-BUILD-SPEC-2026-08.md#L1424-L1425
[r104]: MASTER-BUILD-SPEC-2026-08.md#L5288-L5293
[r105]: MASTER-BUILD-SPEC-2026-08.md#L1452-L1453
[r106]: MASTER-BUILD-SPEC-2026-08.md#L4999-L5001
[r107]: roadmap/december-index.txt#L116
[r108]: MASTER-BUILD-SPEC-2026-08.md#L275-L279
[r109]: MASTER-BUILD-SPEC-2026-08.md#L1435-L1436
[r110]: MASTER-BUILD-SPEC-2026-08.md#L5006
[r111]: MASTER-BUILD-SPEC-2026-08.md#L5294
[r112]: MASTER-BUILD-SPEC-2026-08.md#L5301
[r113]: MASTER-BUILD-SPEC-2026-08.md#L1430
[r114]: MASTER-BUILD-SPEC-2026-08.md#L1377
[r115]: MASTER-BUILD-SPEC-2026-08.md#L1388-L1390
[r116]: MASTER-BUILD-SPEC-2026-08.md#L1392-L1394
[r117]: MASTER-BUILD-SPEC-2026-08.md#L1457-L1458
[r118]: roadmap/december-index.txt#L124
[r119]: MASTER-BUILD-SPEC-2026-08.md#L1410-L1415
[r120]: MASTER-BUILD-SPEC-2026-08.md#L1694-L1699
[r121]: MASTER-BUILD-SPEC-2026-08.md#L6033-L6037
[r122]: MASTER-BUILD-SPEC-2026-08.md#L6043
[r123]: MASTER-BUILD-SPEC-2026-08.md#L6049-L6057
[r124]: MASTER-BUILD-SPEC-2026-08.md#L6215-L6216
[r125]: roadmap/december-index.txt#L128
[r126]: MASTER-BUILD-SPEC-2026-08.md#L1700-L1702
[r127]: MASTER-BUILD-SPEC-2026-08.md#L1896-L1897
[r128]: MASTER-BUILD-SPEC-2026-08.md#L1967-L1968
[r129]: MASTER-BUILD-SPEC-2026-08.md#L1992
[r130]: roadmap/december-index.txt#L130
[r131]: MASTER-BUILD-SPEC-2026-08.md#L4961-L4965
[r132]: MASTER-BUILD-SPEC-2026-08.md#L6111-L6112
[r133]: MASTER-BUILD-SPEC-2026-08.md#L6896-L6900
[r134]: roadmap/december-index.txt#L131
[r135]: MASTER-BUILD-SPEC-2026-08.md#L1835-L1838
[r136]: MASTER-BUILD-SPEC-2026-08.md#L1839-L1841
[r137]: MASTER-BUILD-SPEC-2026-08.md#L1819-L1822
[r138]: roadmap/december-index.txt#L9
[r139]: MASTER-BUILD-SPEC-2026-08.md#L1497
[r140]: MASTER-BUILD-SPEC-2026-08.md#L1706
[r141]: roadmap/december-index.txt#L134
[r142]: roadmap/december-index.txt#L136
[r143]: roadmap/december-index.txt#L139
[r144]: roadmap/december-index.txt#L141
[r145]: roadmap/december-index.txt#L142
[r146]: roadmap/december-index.txt#L144
[r147]: roadmap/december-index.txt#L145
[r148]: roadmap/december-index.txt#L146
[r149]: roadmap/december-index.txt#L148
[r150]: MASTER-BUILD-SPEC-2026-08.md#L1681-L1685
[r151]: roadmap/december-index.txt#L149
[r152]: MASTER-BUILD-SPEC-2026-08.md#L1687-L1689
[r153]: MASTER-BUILD-SPEC-2026-08.md#L1708-L1713
[r154]: MASTER-BUILD-SPEC-2026-08.md#L1715-L1719
[r155]: MASTER-BUILD-SPEC-2026-08.md#L1721-L1725
[r156]: MASTER-BUILD-SPEC-2026-08.md#L1727-L1730
[r157]: MASTER-BUILD-SPEC-2026-08.md#L1732-L1736
[r158]: MASTER-BUILD-SPEC-2026-08.md#L1738-L1741
[r159]: MASTER-BUILD-SPEC-2026-08.md#L1743-L1748
[r160]: MASTER-BUILD-SPEC-2026-08.md#L4349-L4355
[r161]: MASTER-BUILD-SPEC-2026-08.md#L6262-L6266
[r162]: MASTER-BUILD-SPEC-2026-08.md#L7639-L7643
[r163]: roadmap/december-index.txt#L151
[r164]: MASTER-BUILD-SPEC-2026-08.md#L1499-L1506
[r165]: MASTER-BUILD-SPEC-2026-08.md#L1508-L1513
[r166]: MASTER-BUILD-SPEC-2026-08.md#L1833
[r167]: roadmap/december-index.txt#L153
[r168]: MASTER-BUILD-SPEC-2026-08.md#L5327
[r169]: MASTER-BUILD-SPEC-2026-08.md#L1800
[r170]: MASTER-BUILD-SPEC-2026-08.md#L6293-L6296
[r171]: MASTER-BUILD-SPEC-2026-08.md#L5329-L5336
[r172]: MASTER-BUILD-SPEC-2026-08.md#L5340-L5346
[r173]: MASTER-BUILD-SPEC-2026-08.md#L1830-L1831
[r174]: MASTER-BUILD-SPEC-2026-08.md#L1949-L1951
[r175]: roadmap/december-index.txt#L14
[r176]: roadmap/december-index.txt#L15
[r177]: MASTER-BUILD-SPEC-2026-08.md#L1775
[r178]: MASTER-BUILD-SPEC-2026-08.md#L1862
[r179]: MASTER-BUILD-SPEC-2026-08.md#L5305
[r180]: MASTER-BUILD-SPEC-2026-08.md#L6267-L6269
[r181]: MASTER-BUILD-SPEC-2026-08.md#L5318
[r182]: MASTER-BUILD-SPEC-2026-08.md#L1342-L1346
[r183]: MASTER-BUILD-SPEC-2026-08.md#L3622-L3625
[r184]: MASTER-BUILD-SPEC-2026-08.md#L5315
[r185]: MASTER-BUILD-SPEC-2026-08.md#L5316-L5317
[r186]: MASTER-BUILD-SPEC-2026-08.md#L1347-L1352
[r187]: MASTER-BUILD-SPEC-2026-08.md#L5310-L5314
[r188]: MASTER-BUILD-SPEC-2026-08.md#L5259-L5264
[r189]: MASTER-BUILD-SPEC-2026-08.md#L3099
[r190]: MASTER-BUILD-SPEC-2026-08.md#L1864-L1865
[r191]: MASTER-BUILD-SPEC-2026-08.md#L1868
[r192]: MASTER-BUILD-SPEC-2026-08.md#L1866
[r193]: MASTER-BUILD-SPEC-2026-08.md#L4356-L4363
[r194]: MASTER-BUILD-SPEC-2026-08.md#L6115
[r195]: MASTER-BUILD-SPEC-2026-08.md#L1867
[r196]: MASTER-BUILD-SPEC-2026-08.md#L1870
[r197]: MASTER-BUILD-SPEC-2026-08.md#L1869
[r198]: MASTER-BUILD-SPEC-2026-08.md#L6175-L6182
[r199]: MASTER-BUILD-SPEC-2026-08.md#L3525
[r200]: roadmap/december-index.txt#L183
[r201]: MASTER-BUILD-SPEC-2026-08.md#L1801-L1802
[r202]: MASTER-BUILD-SPEC-2026-08.md#L5422-L5424
[r203]: MASTER-BUILD-SPEC-2026-08.md#L6312-L6314
[r204]: roadmap/december-index.txt#L184
[r205]: MASTER-BUILD-SPEC-2026-08.md#L1857-L1858
[r206]: MASTER-BUILD-SPEC-2026-08.md#L6183-L6187
[r207]: MASTER-BUILD-SPEC-2026-08.md#L1912-L1918
[r208]: MASTER-BUILD-SPEC-2026-08.md#L295-L301
[r209]: MASTER-BUILD-SPEC-2026-08.md#L302-L308
[r210]: MASTER-BUILD-SPEC-2026-08.md#L1972-L1973
[r211]: roadmap/december-index.txt#L351
[r212]: MASTER-BUILD-SPEC-2026-08.md#L6332-L6333
[r213]: MASTER-BUILD-SPEC-2026-08.md#L4966-L4967
[r214]: MASTER-BUILD-SPEC-2026-08.md#L6088-L6094
[r215]: MASTER-BUILD-SPEC-2026-08.md#L6096-L6100
[r216]: MASTER-BUILD-SPEC-2026-08.md#L7449-L7454
[r217]: roadmap/december-index.txt#L10
[r218]: roadmap/december-index.txt#L26
[r219]: MASTER-BUILD-SPEC-2026-08.md#L2470
[r220]: MASTER-BUILD-SPEC-2026-08.md#L4997
[r221]: MASTER-BUILD-SPEC-2026-08.md#L5027
[r222]: MASTER-BUILD-SPEC-2026-08.md#L5842
[r223]: MASTER-BUILD-SPEC-2026-08.md#L1847-L1850
[r224]: MASTER-BUILD-SPEC-2026-08.md#L1852-L1856
[r225]: MASTER-BUILD-SPEC-2026-08.md#L1891-L1892
[r226]: MASTER-BUILD-SPEC-2026-08.md#L1899-L1904
[r227]: MASTER-BUILD-SPEC-2026-08.md#L5007-L5009
[r228]: MASTER-BUILD-SPEC-2026-08.md#L1519-L1526
[r229]: roadmap/december-index.txt#L309
[r230]: MASTER-BUILD-SPEC-2026-08.md#L1528-L1531
[r231]: MASTER-BUILD-SPEC-2026-08.md#L5062-L5082
[r232]: MASTER-BUILD-SPEC-2026-08.md#L5084-L5096
[r233]: MASTER-BUILD-SPEC-2026-08.md#L5098-L5113
[r234]: MASTER-BUILD-SPEC-2026-08.md#L5115-L5126
[r235]: MASTER-BUILD-SPEC-2026-08.md#L5128-L5138
[r236]: roadmap/december-index.txt#L310
[r237]: MASTER-BUILD-SPEC-2026-08.md#L1476-L1479
[r238]: MASTER-BUILD-SPEC-2026-08.md#L1481-L1485
[r239]: MASTER-BUILD-SPEC-2026-08.md#L5844-L5850
[r240]: MASTER-BUILD-SPEC-2026-08.md#L134-L140
[r241]: MASTER-BUILD-SPEC-2026-08.md#L5002-L5005
[r242]: MASTER-BUILD-SPEC-2026-08.md#L5029-L5036
[r243]: MASTER-BUILD-SPEC-2026-08.md#L7227-L7233
[r244]: roadmap/december-index.txt#L313
[r245]: MASTER-BUILD-SPEC-2026-08.md#L1533-L1547
[r246]: MASTER-BUILD-SPEC-2026-08.md#L5011-L5016
[r247]: MASTER-BUILD-SPEC-2026-08.md#L5017-L5021
[r248]: MASTER-BUILD-SPEC-2026-08.md#L5045-L5056
[r249]: MASTER-BUILD-SPEC-2026-08.md#L1573
[r250]: roadmap/december-index.txt#L323
[r251]: MASTER-BUILD-SPEC-2026-08.md#L1559-L1571
[r252]: MASTER-BUILD-SPEC-2026-08.md#L1579-L1588
[r253]: MASTER-BUILD-SPEC-2026-08.md#L4982-L4988
[r254]: MASTER-BUILD-SPEC-2026-08.md#L5411-L5416
[r255]: MASTER-BUILD-SPEC-2026-08.md#L5023
[r256]: roadmap/december-index.txt#L325
[r257]: roadmap/december-index.txt#L328
[r258]: MASTER-BUILD-SPEC-2026-08.md#L1590-L1594
[r259]: roadmap/december-index.txt#L12
[r260]: roadmap/december-index.txt#L16
[r261]: MASTER-BUILD-SPEC-2026-08.md#L1210
[r262]: MASTER-BUILD-SPEC-2026-08.md#L326-L333
[r263]: MASTER-BUILD-SPEC-2026-08.md#L334-L337
[r264]: MASTER-BUILD-SPEC-2026-08.md#L1044-L1045
[r265]: MASTER-BUILD-SPEC-2026-08.md#L3140-L3145
[r266]: MASTER-BUILD-SPEC-2026-08.md#L3146-L3149
[r267]: MASTER-BUILD-SPEC-2026-08.md#L3151
[r268]: MASTER-BUILD-SPEC-2026-08.md#L3758-L3763
[r269]: MASTER-BUILD-SPEC-2026-08.md#L4489-L4493
[r270]: MASTER-BUILD-SPEC-2026-08.md#L4947-L4950
[r271]: MASTER-BUILD-SPEC-2026-08.md#L4952-L4955
[r272]: MASTER-BUILD-SPEC-2026-08.md#L5948
[r273]: MASTER-BUILD-SPEC-2026-08.md#L5973
[r274]: MASTER-BUILD-SPEC-2026-08.md#L6013-L6022
[r275]: MASTER-BUILD-SPEC-2026-08.md#L6024-L6027
[r276]: MASTER-BUILD-SPEC-2026-08.md#L6914-L6918
[r277]: MASTER-BUILD-SPEC-2026-08.md#L6920-L6927
[r278]: MASTER-BUILD-SPEC-2026-08.md#L1046
[r279]: MASTER-BUILD-SPEC-2026-08.md#L1060
[r280]: MASTER-BUILD-SPEC-2026-08.md#L1872-L1873
[r281]: MASTER-BUILD-SPEC-2026-08.md#L1052-L1053
[r282]: MASTER-BUILD-SPEC-2026-08.md#L1054-L1055
[r283]: MASTER-BUILD-SPEC-2026-08.md#L1056-L1058
[r284]: MASTER-BUILD-SPEC-2026-08.md#L1194-L1198
[r285]: MASTER-BUILD-SPEC-2026-08.md#L7134-L7142
[r286]: MASTER-BUILD-SPEC-2026-08.md#L4973-L4976
[r287]: MASTER-BUILD-SPEC-2026-08.md#L1111-L1116
[r288]: MASTER-BUILD-SPEC-2026-08.md#L1177-L1182
[r289]: MASTER-BUILD-SPEC-2026-08.md#L1183-L1185
[r290]: MASTER-BUILD-SPEC-2026-08.md#L1186-L1192
[r291]: MASTER-BUILD-SPEC-2026-08.md#L1200-L1203
[r292]: MASTER-BUILD-SPEC-2026-08.md#L1204-L1206
[r293]: MASTER-BUILD-SPEC-2026-08.md#L1945-L1946
[r294]: MASTER-BUILD-SPEC-2026-08.md#L2371-L2378
[r295]: MASTER-BUILD-SPEC-2026-08.md#L4331-L4338
[r296]: MASTER-BUILD-SPEC-2026-08.md#L4518-L4522
[r297]: MASTER-BUILD-SPEC-2026-08.md#L5201-L5206
[r298]: MASTER-BUILD-SPEC-2026-08.md#L5376-L5380
[r299]: MASTER-BUILD-SPEC-2026-08.md#L7633-L7638
[r300]: MASTER-BUILD-SPEC-2026-08.md#L2396-L2400
[r301]: MASTER-BUILD-SPEC-2026-08.md#L3326-L3330
[r302]: MASTER-BUILD-SPEC-2026-08.md#L3987-L3992
[r303]: MASTER-BUILD-SPEC-2026-08.md#L5393-L5399
[r304]: MASTER-BUILD-SPEC-2026-08.md#L7094-L7102
[r305]: MASTER-BUILD-SPEC-2026-08.md#L5373-L5375
[r306]: MASTER-BUILD-SPEC-2026-08.md#L5382-L5383
[r307]: MASTER-BUILD-SPEC-2026-08.md#L1212-L1217
[r308]: MASTER-BUILD-SPEC-2026-08.md#L1219-L1227
[r309]: MASTER-BUILD-SPEC-2026-08.md#L3611-L3616
[r310]: MASTER-BUILD-SPEC-2026-08.md#L5195-L5200
[r311]: MASTER-BUILD-SPEC-2026-08.md#L5243-L5248
[r312]: MASTER-BUILD-SPEC-2026-08.md#L5384-L5387
[r313]: MASTER-BUILD-SPEC-2026-08.md#L5401-L5405
[r314]: MASTER-BUILD-SPEC-2026-08.md#L5417-L5421
[r315]: MASTER-BUILD-SPEC-2026-08.md#L6075-L6077
[r316]: MASTER-BUILD-SPEC-2026-08.md#L1231
[r317]: MASTER-BUILD-SPEC-2026-08.md#L1271-L1274
[r318]: MASTER-BUILD-SPEC-2026-08.md#L5352-L5357
[r319]: MASTER-BUILD-SPEC-2026-08.md#L1293-L1298
[r320]: MASTER-BUILD-SPEC-2026-08.md#L1305-L1310
[r321]: MASTER-BUILD-SPEC-2026-08.md#L3672-L3676
[r322]: MASTER-BUILD-SPEC-2026-08.md#L127-L133
[r323]: MASTER-BUILD-SPEC-2026-08.md#L4339-L4347
[r324]: MASTER-BUILD-SPEC-2026-08.md#L1277-L1285
[r325]: MASTER-BUILD-SPEC-2026-08.md#L1287
[r326]: MASTER-BUILD-SPEC-2026-08.md#L3677-L3678
[r327]: MASTER-BUILD-SPEC-2026-08.md#L5230-L5233
[r328]: MASTER-BUILD-SPEC-2026-08.md#L184-L188
[r329]: MASTER-BUILD-SPEC-2026-08.md#L1233-L1239
[r330]: MASTER-BUILD-SPEC-2026-08.md#L1240-L1243
[r331]: MASTER-BUILD-SPEC-2026-08.md#L1245-L1252
[r332]: MASTER-BUILD-SPEC-2026-08.md#L1253-L1256
[r333]: MASTER-BUILD-SPEC-2026-08.md#L1258-L1265
[r334]: MASTER-BUILD-SPEC-2026-08.md#L1364-L1368
[r335]: MASTER-BUILD-SPEC-2026-08.md#L5249-L5253
[r336]: MASTER-BUILD-SPEC-2026-08.md#L1381
[r337]: MASTER-BUILD-SPEC-2026-08.md#L1139-L1145
[r338]: MASTER-BUILD-SPEC-2026-08.md#L1987-L1988
[r339]: MASTER-BUILD-SPEC-2026-08.md#L1087-L1092
[r340]: MASTER-BUILD-SPEC-2026-08.md#L1093-L1098
[r341]: MASTER-BUILD-SPEC-2026-08.md#L1099-L1105
[r342]: MASTER-BUILD-SPEC-2026-08.md#L1117-L1122
[r343]: MASTER-BUILD-SPEC-2026-08.md#L1124-L1131
[r344]: MASTER-BUILD-SPEC-2026-08.md#L1133
[r345]: MASTER-BUILD-SPEC-2026-08.md#L1146-L1152
[r346]: MASTER-BUILD-SPEC-2026-08.md#L1154-L1159
[r347]: MASTER-BUILD-SPEC-2026-08.md#L1160-L1163
[r348]: MASTER-BUILD-SPEC-2026-08.md#L2358-L2362
[r349]: MASTER-BUILD-SPEC-2026-08.md#L5223-L5229
[r350]: MASTER-BUILD-SPEC-2026-08.md#L6065-L6067
[r351]: MASTER-BUILD-SPEC-2026-08.md#L6082
[r352]: MASTER-BUILD-SPEC-2026-08.md#L1947-L1948
[r353]: MASTER-BUILD-SPEC-2026-08.md#L6068-L6069
[r354]: MASTER-BUILD-SPEC-2026-08.md#L1170-L1171
[r355]: MASTER-BUILD-SPEC-2026-08.md#L1165-L1169
[r356]: MASTER-BUILD-SPEC-2026-08.md#L411-L413
[r357]: MASTER-BUILD-SPEC-2026-08.md#L1383-L1387
[r358]: MASTER-BUILD-SPEC-2026-08.md#L1400-L1408
[r359]: MASTER-BUILD-SPEC-2026-08.md#L6038-L6041
[r360]: roadmap/december-index.txt#L13
[r361]: MASTER-BUILD-SPEC-2026-08.md#L1419
[r362]: MASTER-BUILD-SPEC-2026-08.md#L5914
[r363]: MASTER-BUILD-SPEC-2026-08.md#L5927
[r364]: MASTER-BUILD-SPEC-2026-08.md#L146-L149
[r365]: MASTER-BUILD-SPEC-2026-08.md#L1449-L1451
[r366]: MASTER-BUILD-SPEC-2026-08.md#L1465-L1470
[r367]: MASTER-BUILD-SPEC-2026-08.md#L7380-L7388
[r368]: MASTER-BUILD-SPEC-2026-08.md#L7390-L7397
[r369]: MASTER-BUILD-SPEC-2026-08.md#L2322-L2328
[r370]: MASTER-BUILD-SPEC-2026-08.md#L1461-L1463
[r371]: MASTER-BUILD-SPEC-2026-08.md#L1459-L1460
[r372]: MASTER-BUILD-SPEC-2026-08.md#L1454-L1456
[r373]: MASTER-BUILD-SPEC-2026-08.md#L1316
[r374]: MASTER-BUILD-SPEC-2026-08.md#L1924-L1927
[r375]: MASTER-BUILD-SPEC-2026-08.md#L1943-L1944
[r376]: MASTER-BUILD-SPEC-2026-08.md#L1965-L1966
[r377]: MASTER-BUILD-SPEC-2026-08.md#L3603-L3605
[r378]: MASTER-BUILD-SPEC-2026-08.md#L5295-L5299
[r379]: roadmap/december-index.txt#L267
[r380]: MASTER-BUILD-SPEC-2026-08.md#L1318-L1324
[r381]: MASTER-BUILD-SPEC-2026-08.md#L1329-L1334
[r382]: MASTER-BUILD-SPEC-2026-08.md#L1354-L1358
[r383]: MASTER-BUILD-SPEC-2026-08.md#L1370-L1375
[r384]: MASTER-BUILD-SPEC-2026-08.md#L3576-L3581
[r385]: MASTER-BUILD-SPEC-2026-08.md#L5272-L5277
[r386]: MASTER-BUILD-SPEC-2026-08.md#L1325-L1327
[r387]: MASTER-BUILD-SPEC-2026-08.md#L1426-L1429
[r388]: MASTER-BUILD-SPEC-2026-08.md#L1437-L1440
[r389]: MASTER-BUILD-SPEC-2026-08.md#L3322-L3325
[r390]: MASTER-BUILD-SPEC-2026-08.md#L4732-L4737
[r391]: MASTER-BUILD-SPEC-2026-08.md#L5320-L5323
[r392]: MASTER-BUILD-SPEC-2026-08.md#L7220-L7226
[r393]: MASTER-BUILD-SPEC-2026-08.md#L5337-L5338
[r394]: MASTER-BUILD-SPEC-2026-08.md#L1337-L1340
[r395]: MASTER-BUILD-SPEC-2026-08.md#L1335-L1336
[r396]: MASTER-BUILD-SPEC-2026-08.md#L2024
[r397]: MASTER-BUILD-SPEC-2026-08.md#L1982
[r398]: MASTER-BUILD-SPEC-2026-08.md#L1964
[r399]: MASTER-BUILD-SPEC-2026-08.md#L2006-L2007
[r400]: MASTER-BUILD-SPEC-2026-08.md#L1962
[r401]: MASTER-BUILD-SPEC-2026-08.md#L1938-L1940
[r402]: MASTER-BUILD-SPEC-2026-08.md#L1986
[r403]: MASTER-BUILD-SPEC-2026-08.md#L1341
[r404]: MASTER-BUILD-SPEC-2026-08.md#L1959-L1961
[r405]: MASTER-BUILD-SPEC-2026-08.md#L3589-L3593
[r406]: MASTER-BUILD-SPEC-2026-08.md#L5307-L5309
[r407]: MASTER-BUILD-SPEC-2026-08.md#L1983
[r408]: MASTER-BUILD-SPEC-2026-08.md#L2009
[r409]: MASTER-BUILD-SPEC-2026-08.md#L3583
[r410]: MASTER-BUILD-SPEC-2026-08.md#L3138
[r411]: MASTER-BUILD-SPEC-2026-08.md#L348-L354
[r412]: MASTER-BUILD-SPEC-2026-08.md#L1632-L1638
[r413]: MASTER-BUILD-SPEC-2026-08.md#L1639-L1643
[r414]: MASTER-BUILD-SPEC-2026-08.md#L1645-L1646
[r415]: MASTER-BUILD-SPEC-2026-08.md#L320-L324
[r416]: MASTER-BUILD-SPEC-2026-08.md#L5963-L5971
[r417]: MASTER-BUILD-SPEC-2026-08.md#L1612-L1614
[r418]: MASTER-BUILD-SPEC-2026-08.md#L1648-L1654
[r419]: MASTER-BUILD-SPEC-2026-08.md#L5984-L5987
[r420]: MASTER-BUILD-SPEC-2026-08.md#L6901-L6903
[r421]: MASTER-BUILD-SPEC-2026-08.md#L355-L356
[r422]: MASTER-BUILD-SPEC-2026-08.md#L1619-L1620
[r423]: MASTER-BUILD-SPEC-2026-08.md#L1658
[r424]: MASTER-BUILD-SPEC-2026-08.md#L1608-L1611
[r425]: MASTER-BUILD-SPEC-2026-08.md#L1615-L1616
[r426]: MASTER-BUILD-SPEC-2026-08.md#L339-L347
[r427]: MASTER-BUILD-SPEC-2026-08.md#L1600-L1602
[r428]: MASTER-BUILD-SPEC-2026-08.md#L1622-L1626
[r429]: MASTER-BUILD-SPEC-2026-08.md#L3993-L3994
[r430]: MASTER-BUILD-SPEC-2026-08.md#L5979-L5983
[r431]: MASTER-BUILD-SPEC-2026-08.md#L1604-L1607
[r432]: MASTER-BUILD-SPEC-2026-08.md#L1617-L1618
[r433]: MASTER-BUILD-SPEC-2026-08.md#L1792
[r434]: MASTER-BUILD-SPEC-2026-08.md#L1845
[r435]: MASTER-BUILD-SPEC-2026-08.md#L5234-L5237
[r436]: roadmap/december-index.txt#L344
[r437]: MASTER-BUILD-SPEC-2026-08.md#L2865-L2868
[r438]: MASTER-BUILD-SPEC-2026-08.md#L1796
[r439]: MASTER-BUILD-SPEC-2026-08.md#L1803
[r440]: MASTER-BUILD-SPEC-2026-08.md#L6149-L6154
[r441]: MASTER-BUILD-SPEC-2026-08.md#L1794-L1795
[r442]: MASTER-BUILD-SPEC-2026-08.md#L1805
[r443]: MASTER-BUILD-SPEC-2026-08.md#L1807-L1813
[r444]: MASTER-BUILD-SPEC-2026-08.md#L2836-L2842
[r445]: MASTER-BUILD-SPEC-2026-08.md#L2844-L2848
[r446]: MASTER-BUILD-SPEC-2026-08.md#L2849-L2853
[r447]: MASTER-BUILD-SPEC-2026-08.md#L5426
[r448]: MASTER-BUILD-SPEC-2026-08.md#L657-L664
[r449]: MASTER-BUILD-SPEC-2026-08.md#L1797-L1799
[r450]: MASTER-BUILD-SPEC-2026-08.md#L1894-L1895
[r451]: MASTER-BUILD-SPEC-2026-08.md#L1928-L1930
[r452]: MASTER-BUILD-SPEC-2026-08.md#L6136-L6139
[r453]: roadmap/december-index.txt#L2
[r454]: MASTER-BUILD-SPEC-2026-08.md#L760
[r455]: MASTER-BUILD-SPEC-2026-08.md#L4784
[r456]: MASTER-BUILD-SPEC-2026-08.md#L559-L560
[r457]: MASTER-BUILD-SPEC-2026-08.md#L6717-L6724
[r458]: MASTER-BUILD-SPEC-2026-08.md#L6730-L6732
[r459]: MASTER-BUILD-SPEC-2026-08.md#L7591-L7599
[r460]: MASTER-BUILD-SPEC-2026-08.md#L43-L50
[r461]: MASTER-BUILD-SPEC-2026-08.md#L3542-L3544
[r462]: MASTER-BUILD-SPEC-2026-08.md#L3704-L3711
[r463]: roadmap/december-index.txt#L64
[r464]: MASTER-BUILD-SPEC-2026-08.md#L3751-L3757
[r465]: MASTER-BUILD-SPEC-2026-08.md#L6734-L6735
[r466]: MASTER-BUILD-SPEC-2026-08.md#L611-L619
[r467]: MASTER-BUILD-SPEC-2026-08.md#L3697-L3702
[r468]: MASTER-BUILD-SPEC-2026-08.md#L4465-L4476
[r469]: MASTER-BUILD-SPEC-2026-08.md#L4602-L4611
[r470]: MASTER-BUILD-SPEC-2026-08.md#L2981-L2985
[r471]: MASTER-BUILD-SPEC-2026-08.md#L2986-L2990
[r472]: MASTER-BUILD-SPEC-2026-08.md#L4804-L4811
[r473]: MASTER-BUILD-SPEC-2026-08.md#L550-L557
[r474]: MASTER-BUILD-SPEC-2026-08.md#L4795-L4802
[r475]: MASTER-BUILD-SPEC-2026-08.md#L3347
[r476]: MASTER-BUILD-SPEC-2026-08.md#L7167
[r477]: MASTER-BUILD-SPEC-2026-08.md#L7178
[r478]: MASTER-BUILD-SPEC-2026-08.md#L4012-L4014
[r479]: roadmap/december-index.txt#L612
[r480]: MASTER-BUILD-SPEC-2026-08.md#L2756-L2757
[r481]: MASTER-BUILD-SPEC-2026-08.md#L2763
[r482]: MASTER-BUILD-SPEC-2026-08.md#L4407-L4413
[r483]: MASTER-BUILD-SPEC-2026-08.md#L5576-L5580
[r484]: MASTER-BUILD-SPEC-2026-08.md#L5791-L5798
[r485]: MASTER-BUILD-SPEC-2026-08.md#L6650-L6657
[r486]: MASTER-BUILD-SPEC-2026-08.md#L7180
[r487]: MASTER-BUILD-SPEC-2026-08.md#L7677-L7683
[r488]: MASTER-BUILD-SPEC-2026-08.md#L2760-L2761
[r489]: MASTER-BUILD-SPEC-2026-08.md#L5836-L5838
[r490]: roadmap/december-index.txt#L614
[r491]: MASTER-BUILD-SPEC-2026-08.md#L1443
[r492]: MASTER-BUILD-SPEC-2026-08.md#L2734-L2738
[r493]: MASTER-BUILD-SPEC-2026-08.md#L5581-L5583
[r494]: MASTER-BUILD-SPEC-2026-08.md#L5783-L5790
[r495]: MASTER-BUILD-SPEC-2026-08.md#L5832-L5835
[r496]: MASTER-BUILD-SPEC-2026-08.md#L5858-L5864
[r497]: MASTER-BUILD-SPEC-2026-08.md#L7169-L7174
[r498]: MASTER-BUILD-SPEC-2026-08.md#L777-L781
[r499]: MASTER-BUILD-SPEC-2026-08.md#L2751-L2755
[r500]: MASTER-BUILD-SPEC-2026-08.md#L4000-L4006
[r501]: MASTER-BUILD-SPEC-2026-08.md#L2472-L2478
[r502]: MASTER-BUILD-SPEC-2026-08.md#L5585
[r503]: MASTER-BUILD-SPEC-2026-08.md#L2740-L2744
[r504]: MASTER-BUILD-SPEC-2026-08.md#L2759
[r505]: MASTER-BUILD-SPEC-2026-08.md#L28-L29
[r506]: MASTER-BUILD-SPEC-2026-08.md#L3358-L3360
[r507]: MASTER-BUILD-SPEC-2026-08.md#L4906-L4907
[r508]: MASTER-BUILD-SPEC-2026-08.md#L7186-L7190
[r509]: MASTER-BUILD-SPEC-2026-08.md#L3349-L3351
[r510]: MASTER-BUILD-SPEC-2026-08.md#L3362
[r511]: MASTER-BUILD-SPEC-2026-08.md#L3386-L3390
[r512]: MASTER-BUILD-SPEC-2026-08.md#L3849-L3855
[r513]: MASTER-BUILD-SPEC-2026-08.md#L3900-L3903
[r514]: MASTER-BUILD-SPEC-2026-08.md#L713-L719
[r515]: MASTER-BUILD-SPEC-2026-08.md#L3392-L3394
[r516]: MASTER-BUILD-SPEC-2026-08.md#L609
[r517]: MASTER-BUILD-SPEC-2026-08.md#L2745
[r518]: MASTER-BUILD-SPEC-2026-08.md#L2758
[r519]: MASTER-BUILD-SPEC-2026-08.md#L3083-L3086
[r520]: MASTER-BUILD-SPEC-2026-08.md#L5876-L5883
[r521]: MASTER-BUILD-SPEC-2026-08.md#L280-L284
[r522]: MASTER-BUILD-SPEC-2026-08.md#L3173-L3177
[r523]: MASTER-BUILD-SPEC-2026-08.md#L4084-L4087
[r524]: MASTER-BUILD-SPEC-2026-08.md#L4309-L4318
[r525]: MASTER-BUILD-SPEC-2026-08.md#L7417-L7422
[r526]: MASTER-BUILD-SPEC-2026-08.md#L265-L274
[r527]: MASTER-BUILD-SPEC-2026-08.md#L5916-L5920
[r528]: MASTER-BUILD-SPEC-2026-08.md#L7424-L7431
[r529]: MASTER-BUILD-SPEC-2026-08.md#L1421-L1423
[r530]: MASTER-BUILD-SPEC-2026-08.md#L5852
[r531]: MASTER-BUILD-SPEC-2026-08.md#L1431
[r532]: MASTER-BUILD-SPEC-2026-08.md#L3334
[r533]: roadmap/december-index.txt#L1794
[r534]: MASTER-BUILD-SPEC-2026-08.md#L2726-L2728
[r535]: roadmap/december-index.txt#L1798
[r536]: roadmap/december-index.txt#L1800
[r537]: roadmap/december-index.txt#L4
[r538]: MASTER-BUILD-SPEC-2026-08.md#L166
[r539]: MASTER-BUILD-SPEC-2026-08.md#L251
[r540]: MASTER-BUILD-SPEC-2026-08.md#L3979
[r541]: MASTER-BUILD-SPEC-2026-08.md#L4463
[r542]: MASTER-BUILD-SPEC-2026-08.md#L7156
[r543]: MASTER-BUILD-SPEC-2026-08.md#L5475-L5480
[r544]: MASTER-BUILD-SPEC-2026-08.md#L4263-L4270
[r545]: MASTER-BUILD-SPEC-2026-08.md#L1936
[r546]: MASTER-BUILD-SPEC-2026-08.md#L2161
[r547]: MASTER-BUILD-SPEC-2026-08.md#L6352
[r548]: MASTER-BUILD-SPEC-2026-08.md#L3634-L3641
[r549]: MASTER-BUILD-SPEC-2026-08.md#L1941-L1942
[r550]: MASTER-BUILD-SPEC-2026-08.md#L141-L145
[r551]: MASTER-BUILD-SPEC-2026-08.md#L1981
[r552]: MASTER-BUILD-SPEC-2026-08.md#L1920-L1923
[r553]: MASTER-BUILD-SPEC-2026-08.md#L1932
[r554]: MASTER-BUILD-SPEC-2026-08.md#L2008
[r555]: MASTER-BUILD-SPEC-2026-08.md#L2022
[r556]: roadmap/december-index.txt#L253
[r557]: MASTER-BUILD-SPEC-2026-08.md#L1989
[r558]: roadmap/december-index.txt#L254
[r559]: roadmap/december-index.txt#L255
[r560]: roadmap/december-index.txt#L256
[r561]: roadmap/december-index.txt#L257
[r562]: MASTER-BUILD-SPEC-2026-08.md#L1963
[r563]: roadmap/december-index.txt#L258
[r564]: MASTER-BUILD-SPEC-2026-08.md#L6741-L6748
[r565]: roadmap/december-index.txt#L260
[r566]: MASTER-BUILD-SPEC-2026-08.md#L3594-L3595
[r567]: roadmap/december-index.txt#L264
[r568]: MASTER-BUILD-SPEC-2026-08.md#L2528
[r569]: MASTER-BUILD-SPEC-2026-08.md#L1971
[r570]: MASTER-BUILD-SPEC-2026-08.md#L6271-L6275
[r571]: MASTER-BUILD-SPEC-2026-08.md#L2163-L2171
[r572]: MASTER-BUILD-SPEC-2026-08.md#L2540
[r573]: MASTER-BUILD-SPEC-2026-08.md#L1985
[r574]: MASTER-BUILD-SPEC-2026-08.md#L1979-L1980
[r575]: MASTER-BUILD-SPEC-2026-08.md#L6281-L6285
[r576]: MASTER-BUILD-SPEC-2026-08.md#L6286-L6287
[r577]: MASTER-BUILD-SPEC-2026-08.md#L2546-L2549
[r578]: MASTER-BUILD-SPEC-2026-08.md#L1984
[r579]: MASTER-BUILD-SPEC-2026-08.md#L6289-L6292
[r580]: MASTER-BUILD-SPEC-2026-08.md#L1881-L1882
[r581]: MASTER-BUILD-SPEC-2026-08.md#L6208-L6214
[r582]: MASTER-BUILD-SPEC-2026-08.md#L1887
[r583]: MASTER-BUILD-SPEC-2026-08.md#L1885-L1886
[r584]: MASTER-BUILD-SPEC-2026-08.md#L6254-L6256
[r585]: MASTER-BUILD-SPEC-2026-08.md#L1884
[r586]: MASTER-BUILD-SPEC-2026-08.md#L6218-L6222
[r587]: MASTER-BUILD-SPEC-2026-08.md#L6193-L6197
[r588]: MASTER-BUILD-SPEC-2026-08.md#L1888-L1890
[r589]: MASTER-BUILD-SPEC-2026-08.md#L6228-L6233
[r590]: MASTER-BUILD-SPEC-2026-08.md#L2553
[r591]: MASTER-BUILD-SPEC-2026-08.md#L2000-L2001
[r592]: MASTER-BUILD-SPEC-2026-08.md#L6308-L6311
[r593]: MASTER-BUILD-SPEC-2026-08.md#L2004-L2005
[r594]: MASTER-BUILD-SPEC-2026-08.md#L2002-L2003
[r595]: MASTER-BUILD-SPEC-2026-08.md#L6302-L6306
[r596]: MASTER-BUILD-SPEC-2026-08.md#L2010
[r597]: MASTER-BUILD-SPEC-2026-08.md#L2565
[r598]: MASTER-BUILD-SPEC-2026-08.md#L2018-L2019
[r599]: MASTER-BUILD-SPEC-2026-08.md#L2020
[r600]: MASTER-BUILD-SPEC-2026-08.md#L6320-L6325
[r601]: MASTER-BUILD-SPEC-2026-08.md#L2027
[r602]: MASTER-BUILD-SPEC-2026-08.md#L2021
[r603]: MASTER-BUILD-SPEC-2026-08.md#L2023
[r604]: MASTER-BUILD-SPEC-2026-08.md#L6327-L6331
[r605]: MASTER-BUILD-SPEC-2026-08.md#L2016-L2017
[r606]: MASTER-BUILD-SPEC-2026-08.md#L2025-L2026
[r607]: MASTER-BUILD-SPEC-2026-08.md#L7249
[r608]: roadmap/december-index.txt#L17
[r609]: roadmap/december-index.txt#L25
[r610]: MASTER-BUILD-SPEC-2026-08.md#L4139
[r611]: roadmap/december-index.txt#L484
[r612]: MASTER-BUILD-SPEC-2026-08.md#L1754-L1755
[r613]: MASTER-BUILD-SPEC-2026-08.md#L6106-L6108
[r614]: MASTER-BUILD-SPEC-2026-08.md#L1762
[r615]: MASTER-BUILD-SPEC-2026-08.md#L1765-L1766
[r616]: MASTER-BUILD-SPEC-2026-08.md#L1777-L1779
[r617]: MASTER-BUILD-SPEC-2026-08.md#L6162-L6163
[r618]: MASTER-BUILD-SPEC-2026-08.md#L1767-L1769
[r619]: roadmap/december-index.txt#L491
[r620]: MASTER-BUILD-SPEC-2026-08.md#L1756-L1757
[r621]: MASTER-BUILD-SPEC-2026-08.md#L6113-L6114
[r622]: MASTER-BUILD-SPEC-2026-08.md#L1823-L1825
[r623]: MASTER-BUILD-SPEC-2026-08.md#L3661-L3664
[r624]: MASTER-BUILD-SPEC-2026-08.md#L6109-L6110
[r625]: MASTER-BUILD-SPEC-2026-08.md#L1763-L1764
[r626]: MASTER-BUILD-SPEC-2026-08.md#L6140-L6143
[r627]: MASTER-BUILD-SPEC-2026-08.md#L1782
[r628]: MASTER-BUILD-SPEC-2026-08.md#L1784-L1786
[r629]: MASTER-BUILD-SPEC-2026-08.md#L1758
[r630]: MASTER-BUILD-SPEC-2026-08.md#L5660-L5666
[r631]: MASTER-BUILD-SPEC-2026-08.md#L1780
[r632]: MASTER-BUILD-SPEC-2026-08.md#L1781
[r633]: MASTER-BUILD-SPEC-2026-08.md#L6166
[r634]: MASTER-BUILD-SPEC-2026-08.md#L2413
[r635]: MASTER-BUILD-SPEC-2026-08.md#L2443
[r636]: MASTER-BUILD-SPEC-2026-08.md#L6593
[r637]: MASTER-BUILD-SPEC-2026-08.md#L6612
[r638]: MASTER-BUILD-SPEC-2026-08.md#L6116
[r639]: MASTER-BUILD-SPEC-2026-08.md#L1759-L1760
[r640]: roadmap/december-index.txt#L512
[r641]: roadmap/december-index.txt#L519
[r642]: roadmap/december-index.txt#L526
[r643]: MASTER-BUILD-SPEC-2026-08.md#L7132
[r644]: MASTER-BUILD-SPEC-2026-08.md#L2154-L2157
[r645]: MASTER-BUILD-SPEC-2026-08.md#L2258-L2262
[r646]: roadmap/december-index.txt#L536
[r647]: roadmap/december-index.txt#L537
[r648]: MASTER-BUILD-SPEC-2026-08.md#L2818
[r649]: MASTER-BUILD-SPEC-2026-08.md#L3061
[r650]: roadmap/december-index.txt#L540
[r651]: MASTER-BUILD-SPEC-2026-08.md#L802-L807
[r652]: MASTER-BUILD-SPEC-2026-08.md#L2210-L2218
[r653]: MASTER-BUILD-SPEC-2026-08.md#L3063-L3067
[r654]: MASTER-BUILD-SPEC-2026-08.md#L7320-L7324
[r655]: MASTER-BUILD-SPEC-2026-08.md#L7644-L7648
[r656]: MASTER-BUILD-SPEC-2026-08.md#L2220-L2221
[r657]: MASTER-BUILD-SPEC-2026-08.md#L4376-L4385
[r658]: MASTER-BUILD-SPEC-2026-08.md#L4847-L4851
[r659]: MASTER-BUILD-SPEC-2026-08.md#L4852-L4854
[r660]: MASTER-BUILD-SPEC-2026-08.md#L5922-L5923
[r661]: MASTER-BUILD-SPEC-2026-08.md#L5929-L5937
[r662]: MASTER-BUILD-SPEC-2026-08.md#L7314-L7317
[r663]: roadmap/december-index.txt#L544
[r664]: MASTER-BUILD-SPEC-2026-08.md#L6426-L6431
[r665]: roadmap/december-index.txt#L549
[r666]: MASTER-BUILD-SPEC-2026-08.md#L3072-L3074
[r667]: roadmap/december-index.txt#L550
[r668]: MASTER-BUILD-SPEC-2026-08.md#L64-L65
[r669]: MASTER-BUILD-SPEC-2026-08.md#L2881-L2888
[r670]: MASTER-BUILD-SPEC-2026-08.md#L6676-L6681
[r671]: MASTER-BUILD-SPEC-2026-08.md#L868-L876
[r672]: MASTER-BUILD-SPEC-2026-08.md#L58-L62
[r673]: MASTER-BUILD-SPEC-2026-08.md#L150-L154
[r674]: MASTER-BUILD-SPEC-2026-08.md#L2276-L2277
[r675]: MASTER-BUILD-SPEC-2026-08.md#L2279-L2284
[r676]: MASTER-BUILD-SPEC-2026-08.md#L52-L57
[r677]: MASTER-BUILD-SPEC-2026-08.md#L7309-L7313
[r678]: MASTER-BUILD-SPEC-2026-08.md#L3013-L3015
[r679]: MASTER-BUILD-SPEC-2026-08.md#L7305-L7308
[r680]: MASTER-BUILD-SPEC-2026-08.md#L2996-L3000
[r681]: MASTER-BUILD-SPEC-2026-08.md#L3032-L3035
[r682]: MASTER-BUILD-SPEC-2026-08.md#L95-L100
[r683]: MASTER-BUILD-SPEC-2026-08.md#L155-L158
[r684]: MASTER-BUILD-SPEC-2026-08.md#L189-L193
[r685]: MASTER-BUILD-SPEC-2026-08.md#L2200-L2204
[r686]: MASTER-BUILD-SPEC-2026-08.md#L2242-L2245
[r687]: MASTER-BUILD-SPEC-2026-08.md#L2247-L2252
[r688]: MASTER-BUILD-SPEC-2026-08.md#L2296-L2305
[r689]: MASTER-BUILD-SPEC-2026-08.md#L2307-L2310
[r690]: MASTER-BUILD-SPEC-2026-08.md#L2316-L2320
[r691]: MASTER-BUILD-SPEC-2026-08.md#L2330-L2331
[r692]: MASTER-BUILD-SPEC-2026-08.md#L6354-L6358
[r693]: MASTER-BUILD-SPEC-2026-08.md#L6523-L6530
[r694]: MASTER-BUILD-SPEC-2026-08.md#L2175-L2184
[r695]: MASTER-BUILD-SPEC-2026-08.md#L3087-L3088
[r696]: roadmap/december-index.txt#L27
[r697]: MASTER-BUILD-SPEC-2026-08.md#L2384-L2387
[r698]: MASTER-BUILD-SPEC-2026-08.md#L2402-L2405
[r699]: MASTER-BUILD-SPEC-2026-08.md#L7108-L7113
[r700]: MASTER-BUILD-SPEC-2026-08.md#L3647-L3649
[r701]: MASTER-BUILD-SPEC-2026-08.md#L88-L94
[r702]: MASTER-BUILD-SPEC-2026-08.md#L3865-L3870
[r703]: MASTER-BUILD-SPEC-2026-08.md#L3915-L3917
[r704]: MASTER-BUILD-SPEC-2026-08.md#L4141-L4148
[r705]: MASTER-BUILD-SPEC-2026-08.md#L6687-L6695
[r706]: MASTER-BUILD-SPEC-2026-08.md#L7263-L7268
[r707]: MASTER-BUILD-SPEC-2026-08.md#L7601-L7607
[r708]: MASTER-BUILD-SPEC-2026-08.md#L3545-L3550
[r709]: MASTER-BUILD-SPEC-2026-08.md#L3564-L3566
[r710]: MASTER-BUILD-SPEC-2026-08.md#L3998
[r711]: MASTER-BUILD-SPEC-2026-08.md#L70-L71
[r712]: MASTER-BUILD-SPEC-2026-08.md#L734-L741
[r713]: MASTER-BUILD-SPEC-2026-08.md#L3532-L3533
[r714]: MASTER-BUILD-SPEC-2026-08.md#L4125-L4135
[r715]: MASTER-BUILD-SPEC-2026-08.md#L7437-L7443
[r716]: MASTER-BUILD-SPEC-2026-08.md#L562-L563
[r717]: MASTER-BUILD-SPEC-2026-08.md#L636-L644
[r718]: MASTER-BUILD-SPEC-2026-08.md#L725-L733
[r719]: MASTER-BUILD-SPEC-2026-08.md#L742-L745
[r720]: MASTER-BUILD-SPEC-2026-08.md#L747-L756
[r721]: MASTER-BUILD-SPEC-2026-08.md#L884-L887
[r722]: MASTER-BUILD-SPEC-2026-08.md#L3296-L3301
[r723]: MASTER-BUILD-SPEC-2026-08.md#L7199-L7207
[r724]: MASTER-BUILD-SPEC-2026-08.md#L2791-L2797
[r725]: MASTER-BUILD-SPEC-2026-08.md#L2820-L2826
[r726]: MASTER-BUILD-SPEC-2026-08.md#L6376-L6384
[r727]: MASTER-BUILD-SPEC-2026-08.md#L6386-L6389
[r728]: MASTER-BUILD-SPEC-2026-08.md#L2799-L2806
[r729]: MASTER-BUILD-SPEC-2026-08.md#L997-L1003
[r730]: MASTER-BUILD-SPEC-2026-08.md#L2454-L2462
[r731]: MASTER-BUILD-SPEC-2026-08.md#L2776-L2781
[r732]: MASTER-BUILD-SPEC-2026-08.md#L2808-L2812
[r733]: MASTER-BUILD-SPEC-2026-08.md#L4535-L4544
[r734]: MASTER-BUILD-SPEC-2026-08.md#L4113
[r735]: MASTER-BUILD-SPEC-2026-08.md#L4617
[r736]: MASTER-BUILD-SPEC-2026-08.md#L6931
[r737]: roadmap/december-index.txt#L568
[r738]: MASTER-BUILD-SPEC-2026-08.md#L177-L183
[r739]: MASTER-BUILD-SPEC-2026-08.md#L534-L539
[r740]: MASTER-BUILD-SPEC-2026-08.md#L762-L770
[r741]: MASTER-BUILD-SPEC-2026-08.md#L808-L813
[r742]: MASTER-BUILD-SPEC-2026-08.md#L2286-L2290
[r743]: MASTER-BUILD-SPEC-2026-08.md#L2902-L2907
[r744]: MASTER-BUILD-SPEC-2026-08.md#L2908-L2914
[r745]: MASTER-BUILD-SPEC-2026-08.md#L3782-L3784
[r746]: MASTER-BUILD-SPEC-2026-08.md#L4020-L4027
[r747]: MASTER-BUILD-SPEC-2026-08.md#L4495-L4506
[r748]: MASTER-BUILD-SPEC-2026-08.md#L4619-L4627
[r749]: MASTER-BUILD-SPEC-2026-08.md#L4832-L4836
[r750]: MASTER-BUILD-SPEC-2026-08.md#L4837-L4839
[r751]: MASTER-BUILD-SPEC-2026-08.md#L6933-L6939
[r752]: MASTER-BUILD-SPEC-2026-08.md#L2916
[r753]: MASTER-BUILD-SPEC-2026-08.md#L4840-L4841
[r754]: MASTER-BUILD-SPEC-2026-08.md#L3786-L3789
[r755]: MASTER-BUILD-SPEC-2026-08.md#L4864-L4869
[r756]: MASTER-BUILD-SPEC-2026-08.md#L621-L625
[r757]: MASTER-BUILD-SPEC-2026-08.md#L666
[r758]: MASTER-BUILD-SPEC-2026-08.md#L698-L704
[r759]: MASTER-BUILD-SPEC-2026-08.md#L705-L706
[r760]: MASTER-BUILD-SPEC-2026-08.md#L708-L711
[r761]: MASTER-BUILD-SPEC-2026-08.md#L3527-L3531
[r762]: MASTER-BUILD-SPEC-2026-08.md#L4115-L4124
[r763]: roadmap/december-index.txt#L575
[r764]: MASTER-BUILD-SPEC-2026-08.md#L2655-L2660
[r765]: MASTER-BUILD-SPEC-2026-08.md#L2662-L2664
[r766]: MASTER-BUILD-SPEC-2026-08.md#L2666
[r767]: MASTER-BUILD-SPEC-2026-08.md#L3510-L3514
[r768]: MASTER-BUILD-SPEC-2026-08.md#L3521
[r769]: MASTER-BUILD-SPEC-2026-08.md#L6663-L6670
[r770]: MASTER-BUILD-SPEC-2026-08.md#L3171
[r771]: MASTER-BUILD-SPEC-2026-08.md#L3203
[r772]: MASTER-BUILD-SPEC-2026-08.md#L3398
[r773]: MASTER-BUILD-SPEC-2026-08.md#L3420
[r774]: MASTER-BUILD-SPEC-2026-08.md#L6534
[r775]: MASTER-BUILD-SPEC-2026-08.md#L6003-L6007
[r776]: MASTER-BUILD-SPEC-2026-08.md#L2048
[r777]: MASTER-BUILD-SPEC-2026-08.md#L5993-L5996
[r778]: MASTER-BUILD-SPEC-2026-08.md#L2173
[r779]: MASTER-BUILD-SPEC-2026-08.md#L4824-L4826
[r780]: MASTER-BUILD-SPEC-2026-08.md#L5997-L6001
[r781]: MASTER-BUILD-SPEC-2026-08.md#L4093
[r782]: MASTER-BUILD-SPEC-2026-08.md#L4432-L4439
[r783]: MASTER-BUILD-SPEC-2026-08.md#L4089-L4091
[r784]: MASTER-BUILD-SPEC-2026-08.md#L6235
[r785]: MASTER-BUILD-SPEC-2026-08.md#L4817-L4822
[r786]: MASTER-BUILD-SPEC-2026-08.md#L6344-L6348
[r787]: MASTER-BUILD-SPEC-2026-08.md#L3187
[r788]: MASTER-BUILD-SPEC-2026-08.md#L4913-L4917
[r789]: MASTER-BUILD-SPEC-2026-08.md#L253-L264
[r790]: MASTER-BUILD-SPEC-2026-08.md#L4569-L4572
[r791]: MASTER-BUILD-SPEC-2026-08.md#L1062
[r792]: MASTER-BUILD-SPEC-2026-08.md#L4918-L4923
[r793]: MASTER-BUILD-SPEC-2026-08.md#L3473-L3478
[r794]: MASTER-BUILD-SPEC-2026-08.md#L30-L33
[r795]: MASTER-BUILD-SPEC-2026-08.md#L2870-L2875
[r796]: MASTER-BUILD-SPEC-2026-08.md#L2896
[r797]: MASTER-BUILD-SPEC-2026-08.md#L2929-L2933
[r798]: MASTER-BUILD-SPEC-2026-08.md#L5634-L5639
[r799]: MASTER-BUILD-SPEC-2026-08.md#L6536-L6539
[r800]: MASTER-BUILD-SPEC-2026-08.md#L5627-L5632
[r801]: MASTER-BUILD-SPEC-2026-08.md#L5645-L5649
[r802]: MASTER-BUILD-SPEC-2026-08.md#L6940-L6943
[r803]: MASTER-BUILD-SPEC-2026-08.md#L602-L605
[r804]: MASTER-BUILD-SPEC-2026-08.md#L3236
[r805]: MASTER-BUILD-SPEC-2026-08.md#L5591-L5598
[r806]: MASTER-BUILD-SPEC-2026-08.md#L6763-L6766
[r807]: MASTER-BUILD-SPEC-2026-08.md#L3430-L3431
[r808]: MASTER-BUILD-SPEC-2026-08.md#L5600-L5606
[r809]: MASTER-BUILD-SPEC-2026-08.md#L4591
[r810]: MASTER-BUILD-SPEC-2026-08.md#L2628-L2634
[r811]: MASTER-BUILD-SPEC-2026-08.md#L3497
[r812]: MASTER-BUILD-SPEC-2026-08.md#L3923-L3928
[r813]: MASTER-BUILD-SPEC-2026-08.md#L4524-L4533
[r814]: MASTER-BUILD-SPEC-2026-08.md#L2648-L2649
[r815]: MASTER-BUILD-SPEC-2026-08.md#L6505-L6512
[r816]: MASTER-BUILD-SPEC-2026-08.md#L6513-L6517
[r817]: MASTER-BUILD-SPEC-2026-08.md#L4082
[r818]: MASTER-BUILD-SPEC-2026-08.md#L6912
[r819]: MASTER-BUILD-SPEC-2026-08.md#L4097
[r820]: MASTER-BUILD-SPEC-2026-08.md#L6947
[r821]: MASTER-BUILD-SPEC-2026-08.md#L6963
[r822]: MASTER-BUILD-SPEC-2026-08.md#L6981
[r823]: MASTER-BUILD-SPEC-2026-08.md#L204
[r824]: MASTER-BUILD-SPEC-2026-08.md#L3935
