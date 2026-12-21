# DoUKnowBall implementation roadmap

The [December specification index](roadmap/december-index.txt) is primary. Retain every unique [August requirement](MASTER-BUILD-SPEC-2026-08.md), including its nested lists, constraints and edge cases. The [checkpoint](../PRODUCT_STATUS.md) records the active batch and release gates. The [August index](MASTER-PROGRESS.md) preserves previous evidence.

50 work areas cover 35 chapters, 1,447 numbered references and 361 August sections. The 1,436 action rows group reviewed overlaps. A related August section may apply to multiple areas. Carry its distinct criteria through the relevant release tests.

Use chapter 30 within the owner’s order. Start with reports and preservation, then Soccer Career, Club Manager, the shared UI and the remaining games. The index keeps source line numbers. The [worked examples](#december-scenarios) cover the original December brief from line 1870 through the catalog introduction, the register instructions and final coverage checks.

The [August checks](#august-checks) retain earlier details and link reviewed source ranges to their December actions. An area link signals relevance. Only a reviewed range identifies a specific shared check.

Of 361 August sections, 361 have detailed checks for all source text and 0 still need comparison. Of 1132 reviewed ranges, 666 relate to December actions and 466 retain separate checks. Source coverage does not establish that the game passes a check.

**Implementation by action row**

1,307 review · 118 partial · 11 local tests · 0 blocked · 0 verified live · 0 inapplicable

Unchecked entries need review. Local tests cover the cited behavior in a fixture. Partial work still has known gaps. Every grouped ID and check must pass before a shared result can be marked verified live. Historical grades never establish current behavior.

Edit roadmap/areas.txt, roadmap/evidence.json, roadmap/august-links.json and roadmap/december-scenarios.json. Review shared actions in scripts/buildRoadmap.py. Run python3 scripts/buildRoadmap.py to regenerate and add --check to validate.

## Report submission, triage and verification

December [§28](roadmap/december-index.txt#L28) · [§29](roadmap/december-index.txt#L29)

August [19 · Report issue system](MASTER-BUILD-SPEC-2026-08.md#L817) · [122 · Admin console](MASTER-BUILD-SPEC-2026-08.md#L3226) · [123 · Report issue admin workflow](MASTER-BUILD-SPEC-2026-08.md#L3245) · [D133 · Bug priority](MASTER-BUILD-SPEC-2026-08.md#L6841) · [D142 · Owner admin dashboard, daily view](MASTER-BUILD-SPEC-2026-08.md#L7010) · [D143 · Owner dashboard, game view](MASTER-BUILD-SPEC-2026-08.md#L7025) · [D144 · Owner dashboard, data view](MASTER-BUILD-SPEC-2026-08.md#L7040) · [D145 · Owner dashboard, monetization view](MASTER-BUILD-SPEC-2026-08.md#L7052)

### X116 · Admin feedback

Check — Admin totals reconcile across filters and pages without exposing private submissions.

- [ ] [X116.1](roadmap/december-index.txt#L1774) Select affected game · [August 0 L24-27](MASTER-BUILD-SPEC-2026-08.md#L24-L27) · [August 4 L194-200](MASTER-BUILD-SPEC-2026-08.md#L194-L200) · [August 10 L509-516](MASTER-BUILD-SPEC-2026-08.md#L509-L516) · [August 17 L775-776](MASTER-BUILD-SPEC-2026-08.md#L775-L776) · [August 19 L819](MASTER-BUILD-SPEC-2026-08.md#L819) · [August 19 L840-849](MASTER-BUILD-SPEC-2026-08.md#L840-L849) · [August 19 L862](MASTER-BUILD-SPEC-2026-08.md#L862) · [August 20 L877-883](MASTER-BUILD-SPEC-2026-08.md#L877-L883) · [August 93 L2699-2702](MASTER-BUILD-SPEC-2026-08.md#L2699-L2702) · [August 107 L3005](MASTER-BUILD-SPEC-2026-08.md#L3005) · [August 160 L3839-3843](MASTER-BUILD-SPEC-2026-08.md#L3839-L3843) · [August 161 L3885-3892](MASTER-BUILD-SPEC-2026-08.md#L3885-L3892) · [August 165 L3967-3972](MASTER-BUILD-SPEC-2026-08.md#L3967-L3972) · [August B L4297-4303](MASTER-BUILD-SPEC-2026-08.md#L4297-L4303) · [August B L4326-4329](MASTER-BUILD-SPEC-2026-08.md#L4326-L4329) · [August D8 L4716-4720](MASTER-BUILD-SPEC-2026-08.md#L4716-L4720) · [August D17 L4900-4904](MASTER-BUILD-SPEC-2026-08.md#L4900-L4904) · [August D157 L7208-7214](MASTER-BUILD-SPEC-2026-08.md#L7208-L7214) · [August D163 L7279-7283](MASTER-BUILD-SPEC-2026-08.md#L7279-L7283) · [August I L7444-7447](MASTER-BUILD-SPEC-2026-08.md#L7444-L7447) · [August N L7572-7578](MASTER-BUILD-SPEC-2026-08.md#L7572-L7578) · [August Q L7685-7689](MASTER-BUILD-SPEC-2026-08.md#L7685-L7689) · [Local tests](../src/test/reportDetails.test.tsx) — The footer can target any listed game or one of five direct game routes. Checked routing through the relay and fallback and exclusion of unrelated career data. In-game buttons retain their own game.
- [ ] [X116.2](roadmap/december-index.txt#L1775) Attach anonymous diagnostics by choice · [August 19 L840-849](MASTER-BUILD-SPEC-2026-08.md#L840-L849) · [August 19 L862](MASTER-BUILD-SPEC-2026-08.md#L862) · [August 160 L3839-3843](MASTER-BUILD-SPEC-2026-08.md#L3839-L3843) · [August B L4387-4395](MASTER-BUILD-SPEC-2026-08.md#L4387-L4395) · [Local tests](../src/test/reportDetails.test.tsx) — Game and footer forms let players exclude diagnostics and optional game details. Both delivery paths preserve that choice. Check the published form and server relay before release. The Soccer Career vote review can attach both recorded score lines. Names and hypothetical results are excluded. Turning off game details omits the ballot. A local admin queue received the original 50 points while the player previewed 61.5. The opt-out case omitted all automatic game and browser details.
- [ ] [X116.3](roadmap/december-index.txt#L1776) Choose issue type · [August 19 L821-836](MASTER-BUILD-SPEC-2026-08.md#L821-L836) · [August 19 L860](MASTER-BUILD-SPEC-2026-08.md#L860) · [August 107 L3005](MASTER-BUILD-SPEC-2026-08.md#L3005) · [August 160 L3839-3843](MASTER-BUILD-SPEC-2026-08.md#L3839-L3843) · [August 161 L3885-3892](MASTER-BUILD-SPEC-2026-08.md#L3885-L3892) · [August D143 L7034-7035](MASTER-BUILD-SPEC-2026-08.md#L7034-L7035) · [Partial](../src/test/reportDetails.test.tsx) — Category prompts ask for steps, expected outcome and relevant details. NFL Connect 4 reports can attach the refused turn and clues. Test report coverage on each game.
- [ ] [X116.4](roadmap/december-index.txt#L1777) Capture reproduction steps · [August 19 L838](MASTER-BUILD-SPEC-2026-08.md#L838) · [August 19 L862](MASTER-BUILD-SPEC-2026-08.md#L862) · [August D157 L7208-7214](MASTER-BUILD-SPEC-2026-08.md#L7208-L7214) · [August Q L7685-7689](MASTER-BUILD-SPEC-2026-08.md#L7685-L7689) · [Partial](../src/test/reportSteps.test.tsx) — Players can add steps, expected result and frequency in game and in the footer. Both delivery paths respect removal and category changes. Typed details stay in the message when diagnostics are off. Reviewers can filter and search the steps. With details enabled, the admin queue can show the latest Soccer Career progression attempt and current decision, Club Manager search counts and window status, the active screen and save warnings for NBA, NFL, MLB and NHL My Career, Squad Deal position and case counts, and the current panel, last match action and storage warning for both Aussie Rules modes. A visible Classic Soccer Grid or Hockey Grid review can include the cell, both clues, ruling and a recognized roster entry. Unmatched free text and checker messages stay out. Check remaining games and the published relay. These details cannot recover the original reports. A report from a disputed vote can identify the selected rival by rank and show both point calculations to the reviewer.
- [ ] [X116.5](roadmap/december-index.txt#L1778) Filter reopened reports · [August 19 L851-855](MASTER-BUILD-SPEC-2026-08.md#L851-L855) · [August 122 L3228-3229](MASTER-BUILD-SPEC-2026-08.md#L3228-L3229) · [August 123 L3247-3254](MASTER-BUILD-SPEC-2026-08.md#L3247-L3254) · [August 123 L3256-3260](MASTER-BUILD-SPEC-2026-08.md#L3256-L3260) · [August 123 L3262-3267](MASTER-BUILD-SPEC-2026-08.md#L3262-L3267) · [August D2 L4580-4582](MASTER-BUILD-SPEC-2026-08.md#L4580-L4582) · [August D142 L7018](MASTER-BUILD-SPEC-2026-08.md#L7018) · [August D163 L7284-7286](MASTER-BUILD-SPEC-2026-08.md#L7284-L7286) · [Local tests](../src/test/adminReportSearch.test.tsx) — Filter all submissions by New York dates. After the reopen migration, isolate earlier reports last reopened in the window, including reclosed cases. Show counts before and after grouping linked duplicates. Older reopening history remains unknown. Reviewers can narrow the list to one exact script location and then return to all error references. All 52 queue tests passed across runs, including a separate sign-in rerun. A concurrent status or priority change prevents the stale update, including on older schemas. Phone and desktop checks used fictional reports.
- [ ] [X116.6](roadmap/december-index.txt#L1779) Merge duplicate references · [August 122 L3228-3229](MASTER-BUILD-SPEC-2026-08.md#L3228-L3229) · [August 123 L3247-3254](MASTER-BUILD-SPEC-2026-08.md#L3247-L3254) · [Local tests](../src/test/reportDuplicates.test.tsx) — A reviewer can search across games, link a duplicate to an original and follow both directions without losing notes or submissions. Reopening detaches the link and retains its history. Reject stale updates, chains and self-links. Requires the references migration. Admin search supports quoted phrases within a field and distinguishes numeric references such as #1 and #10. Unquoted terms can still match across fields.
- [ ] [X116.7](roadmap/december-index.txt#L1780) Track verification build · [August 19 L856-859](MASTER-BUILD-SPEC-2026-08.md#L856-L859) · [August 159 L3815-3821](MASTER-BUILD-SPEC-2026-08.md#L3815-L3821) · [August D1 L4556-4563](MASTER-BUILD-SPEC-2026-08.md#L4556-L4563) · [August Q L7685-7689](MASTER-BUILD-SPEC-2026-08.md#L7685-L7689) · [Local tests](../src/test/reportReview.test.tsx) — Private reviews require the tested release or commit on upgraded databases. Search finds the recorded build. Removing verification preserves the original review in history. This is a reviewer-entered reference. The site does not infer which release was tested.
- [ ] [X116.8](roadmap/december-index.txt#L1781) Reopen with evidence · [August 19 L856-859](MASTER-BUILD-SPEC-2026-08.md#L856-L859) · [August 123 L3247-3254](MASTER-BUILD-SPEC-2026-08.md#L3247-L3254) · [Local tests](../supabase/tests/admin_report_review.test.sql) — A reopen adds private evidence, clears verification, preserves the original fix and rejects stale retries. Tested database permissions and UI failure recovery. Needs migration and live checks.

## Save safety, checkpoints and recovery

December [§3](roadmap/december-index.txt#L3) · [§6](roadmap/december-index.txt#L6)

August [26 · Club Manager save setup](MASTER-BUILD-SPEC-2026-08.md#L1042) · [128 · Save system](MASTER-BUILD-SPEC-2026-08.md#L3366) · [129 · Offline / connection resilience](MASTER-BUILD-SPEC-2026-08.md#L3384) · [D2 · Database Design Principles](MASTER-BUILD-SPEC-2026-08.md#L4567) · [D57 · Save UI](MASTER-BUILD-SPEC-2026-08.md#L5670) · [D58 · Save recovery](MASTER-BUILD-SPEC-2026-08.md#L5692) · [D152 · Never punish refresh](MASTER-BUILD-SPEC-2026-08.md#L7146)

### D01 · Resume

- [ ] [D01.1](roadmap/december-index.txt#L37) Open the exact save and pending decision · [August 1 L67-68](MASTER-BUILD-SPEC-2026-08.md#L67-L68) · [August 2 L101-105](MASTER-BUILD-SPEC-2026-08.md#L101-L105) · [August 11 L541-542](MASTER-BUILD-SPEC-2026-08.md#L541-L542) · [August 153 L3717-3718](MASTER-BUILD-SPEC-2026-08.md#L3717-L3718) · [August 153 L3720-3726](MASTER-BUILD-SPEC-2026-08.md#L3720-L3726) · [August 174 L4149-4157](MASTER-BUILD-SPEC-2026-08.md#L4149-L4157) · [August 178 L4236-4240](MASTER-BUILD-SPEC-2026-08.md#L4236-L4240) · [August B L4304-4307](MASTER-BUILD-SPEC-2026-08.md#L4304-L4307) · [August B L4320-4325](MASTER-BUILD-SPEC-2026-08.md#L4320-L4325) · [August D57 L5681-5684](MASTER-BUILD-SPEC-2026-08.md#L5681-L5684) · [August D134 L6868-6875](MASTER-BUILD-SPEC-2026-08.md#L6868-L6875) · [August D134 L6876-6879](MASTER-BUILD-SPEC-2026-08.md#L6876-L6879) · [August D135 L6890-6895](MASTER-BUILD-SPEC-2026-08.md#L6890-L6895) · [August D152 L7148-7152](MASTER-BUILD-SPEC-2026-08.md#L7148-L7152) · [August D156 L7191-7193](MASTER-BUILD-SPEC-2026-08.md#L7191-L7193) · [Partial](../src/test/refereeScreen.test.tsx) — Referee Career reopens the exact pending ruling, including assistance used. Refused writes preserve play. Test the full decision set across the remaining modes and devices.
- [ ] [D01.2](roadmap/december-index.txt#L38) Preview opponent and in-world date · [Partial](../src/test/soccerCareerSlotPreview.test.tsx) — View a saved league opponent, venue, round and recorded date where available. Finished rounds show the score. An unfinished fixture keeps its score hidden. Check additional competitions, careers and modes.
- [ ] [D01.3](roadmap/december-index.txt#L39) Choose another slot · [August 11 L541-542](MASTER-BUILD-SPEC-2026-08.md#L541-L542) · [August 128 L3368-3371](MASTER-BUILD-SPEC-2026-08.md#L3368-L3371) · [August D57 L5672-5676](MASTER-BUILD-SPEC-2026-08.md#L5672-L5676) · [August D57 L5685-5688](MASTER-BUILD-SPEC-2026-08.md#L5685-L5688) · [Partial](../src/test/soccerCareerCopies.test.tsx) — Soccer Career supports separate names for saves, independent copies and an empty destination before migration. Renaming preserves a backup. Aussie Rules Manager reads back a backup before replacing an unrecognized full season. Check the remaining games.
- [ ] [D01.5](roadmap/december-index.txt#L41) See last session changes · [August 2 L101-105](MASTER-BUILD-SPEC-2026-08.md#L101-L105) · [August D57 L5677-5679](MASTER-BUILD-SPEC-2026-08.md#L5677-L5679) · [Partial](../scripts/qa/soccerCareerCopyBrowser.mjs) — Browser favorites survive a Soccer Career rename, signing and reload. Last played tracks verified changes during play. Saving a label or making a copy cannot invent a session. Compare the stage, team change, rating and recorded skill changes in career details. Check account saves and the other games separately.

Shared decisions · D01.4 → D84.4

### D84 · Saves

- [ ] [D01.4](roadmap/december-index.txt#L40) Recover the previous checkpoint / [D84.4](roadmap/december-index.txt#L620) Restore last valid state / [X117.8](roadmap/december-index.txt#L1791) Restore valid backup · [August D58 L5694-5699](MASTER-BUILD-SPEC-2026-08.md#L5694-L5699) · [August D58 L5701](MASTER-BUILD-SPEC-2026-08.md#L5701) · [August D135 L6904-6908](MASTER-BUILD-SPEC-2026-08.md#L6904-L6908) · [August Q L7671-7675](MASTER-BUILD-SPEC-2026-08.md#L7671-L7675) · [Partial](../src/test/soccerCareerSaveRecovery.test.tsx) — Soccer Career supports export, recovery and verified backup before repair. A missing appeal ruling can be reconstructed from its saved draw. Without proof, keep prior suspensions and outstanding decisions. Check other games and original affected devices.
- [ ] [D84.1](roadmap/december-index.txt#L617) Name a branch · [August D57 L5681-5684](MASTER-BUILD-SPEC-2026-08.md#L5681-L5684) · [Partial](../src/test/soccerCareerCopies.test.tsx) — Soccer Career supports separate names for saves, independent copies and an empty destination before migration. Renaming preserves a backup. Aussie Rules Manager reads back a backup before replacing an unrecognized full season. Check the remaining games.
- [ ] [D84.2](roadmap/december-index.txt#L618) Export supported save · [Partial](../src/test/soccerCareerSaveRecovery.test.tsx) — Soccer Career supports export, recovery and verified backup before repair. A missing appeal ruling can be reconstructed from its saved draw. Without proof, keep prior suspensions and outstanding decisions. Check other games and original affected devices.
- [ ] [D84.3](roadmap/december-index.txt#L619) Preview import compatibility · [August 128 L3377-3380](MASTER-BUILD-SPEC-2026-08.md#L3377-L3380) · [Partial](../src/test/soccerCareerCopies.test.tsx) — Preview a Soccer Career archive, file, active career or checkpoint before writing. The preview identifies the format, next decision and score restrictions. A successful format check cannot guarantee every historical item is available.
- [ ] [D84.5](roadmap/december-index.txt#L621) Resolve device conflict · [August 125 L3315-3320](MASTER-BUILD-SPEC-2026-08.md#L3315-L3320) · [August 128 L3372-3375](MASTER-BUILD-SPEC-2026-08.md#L3372-L3375) · [Partial](../src/test/soccerCareerAccountSaves.test.tsx) — Soccer Career compares browser and account names, stage, season and recorded save times. Selecting a version checks the account revision and the local bytes. Test live account sync, additional devices and other games.
- [ ] [D84.6](roadmap/december-index.txt#L622) Inspect last successful save · [August 128 L3368-3371](MASTER-BUILD-SPEC-2026-08.md#L3368-L3371) · [August 166 L3981-3986](MASTER-BUILD-SPEC-2026-08.md#L3981-L3986) · [August 168 L4031-4035](MASTER-BUILD-SPEC-2026-08.md#L4031-L4035) · [August D1 L4508-4517](MASTER-BUILD-SPEC-2026-08.md#L4508-L4517) · [August D8 L4707-4715](MASTER-BUILD-SPEC-2026-08.md#L4707-L4715) · [August D8 L4727-4731](MASTER-BUILD-SPEC-2026-08.md#L4727-L4731) · [Partial](../src/test/soccerCareerAccountSaves.test.tsx) — Soccer Career compares browser and account names, stage, season and recorded save times. Selecting a version checks the account revision and the local bytes. Test live account sync, additional devices and other games.

### X003 · Continue

Check — In-world date remains distinct from real save time.

- [ ] [X003.1](roadmap/december-index.txt#L644) Inspect last opponent · [August D57 L5677-5679](MASTER-BUILD-SPEC-2026-08.md#L5677-L5679) · [Partial](../src/test/soccerCareerSlotPreview.test.tsx) — View a saved league opponent, venue, round and recorded date where available. Finished rounds show the score. An unfinished fixture keeps its score hidden. Check additional competitions, careers and modes.
- [ ] [X003.2](roadmap/december-index.txt#L645) View pending offers · [Partial](../src/test/soccerCareerSlotPreview.test.tsx) — Inspect pending first contracts, transfer offers and loans from a Soccer Career slot without accepting a deal. Keep readable offers and flag damaged data. Review other sports and modes.
- [ ] [X003.3](roadmap/december-index.txt#L646) See device save time · [Partial](../src/test/soccerCareerAccountSaves.test.tsx) — Soccer Career compares browser and account names, stage, season and recorded save times. Selecting a version checks the account revision and the local bytes. Test live account sync, additional devices and other games.
- [ ] [X003.4](roadmap/december-index.txt#L647) Preview save rules · [Partial](../src/test/soccerCareerCopies.test.tsx) — Preview a Soccer Career archive, file, active career or checkpoint before writing. The preview identifies the format, next decision and score restrictions. A successful format check cannot guarantee every historical item is available.
- [ ] [X003.5](roadmap/december-index.txt#L648) Rename slot · [Partial](../src/test/soccerCareerCopies.test.tsx) — Soccer Career supports separate names for saves, independent copies and an empty destination before migration. Renaming preserves a backup. Aussie Rules Manager reads back a backup before replacing an unrecognized full season. Check the remaining games.
- [ ] [X003.6](roadmap/december-index.txt#L649) Sort by last played · [August 13 L646-655](MASTER-BUILD-SPEC-2026-08.md#L646-L655) · [August 153 L3720-3726](MASTER-BUILD-SPEC-2026-08.md#L3720-L3726) · [August D57 L5677-5679](MASTER-BUILD-SPEC-2026-08.md#L5677-L5679) · [Partial](../scripts/qa/soccerCareerCopyBrowser.mjs) — Browser favorites survive a Soccer Career rename, signing and reload. Last played tracks verified changes during play. Saving a label or making a copy cannot invent a session. Compare the stage, team change, rating and recorded skill changes in career details. Check account saves and the other games separately.
- [ ] [X003.7](roadmap/december-index.txt#L650) Favorite an older world · [Partial](../scripts/qa/soccerCareerCopyBrowser.mjs) — Browser favorites survive a Soccer Career rename, signing and reload. Last played tracks verified changes during play. Saving a label or making a copy cannot invent a session. Compare the stage, team change, rating and recorded skill changes in career details. Check account saves and the other games separately.
- [ ] [X003.8](roadmap/december-index.txt#L651) Inspect storage size · [Partial](../src/test/soccerCareerSlotPreview.test.tsx) — Soccer Career reports the UTF-8 size of the saved payload. Browser quota, checkpoints, additional backups and account copies are separate.

### X117 · Save recovery

Check — Failed conversion leaves source bytes untouched.

- [ ] [X117.1](roadmap/december-index.txt#L1784) Preview migration · [August 128 L3372-3375](MASTER-BUILD-SPEC-2026-08.md#L3372-L3375) · [August 128 L3377-3380](MASTER-BUILD-SPEC-2026-08.md#L3377-L3380) · [August B L4414-4418](MASTER-BUILD-SPEC-2026-08.md#L4414-L4418) · [Partial](../src/test/soccerCareerCopies.test.tsx) — Preview a Soccer Career archive, file, active career or checkpoint before writing. The preview identifies the format, next decision and score restrictions. A successful format check cannot guarantee every historical item is available.
- [ ] [X117.2](roadmap/december-index.txt#L1785) Compare timestamps and progress · [August D57 L5677-5679](MASTER-BUILD-SPEC-2026-08.md#L5677-L5679) · [Partial](../src/test/soccerCareerAccountSaves.test.tsx) — Soccer Career compares browser and account names, stage, season and recorded save times. Selecting a version checks the account revision and the local bytes. Test live account sync, additional devices and other games.
- [ ] [X117.3](roadmap/december-index.txt#L1786) Duplicate before conversion · [August 128 L3377-3380](MASTER-BUILD-SPEC-2026-08.md#L3377-L3380) · [August D57 L5681-5684](MASTER-BUILD-SPEC-2026-08.md#L5681-L5684) · [Partial](../src/test/soccerCareerCopies.test.tsx) — Soccer Career supports separate names for saves, independent copies and an empty destination before migration. Renaming preserves a backup. Aussie Rules Manager reads back a backup before replacing an unrecognized full season. Check the remaining games.
- [ ] [X117.4](roadmap/december-index.txt#L1787) Choose device copy · [August 125 L3315-3320](MASTER-BUILD-SPEC-2026-08.md#L3315-L3320) · [August 128 L3372-3375](MASTER-BUILD-SPEC-2026-08.md#L3372-L3375) · [Partial](../src/test/soccerCareerAccountSaves.test.tsx) — Soccer Career compares browser and account names, stage, season and recorded save times. Selecting a version checks the account revision and the local bytes. Test live account sync, additional devices and other games.
- [ ] [X117.5](roadmap/december-index.txt#L1788) Inspect last checkpoint · [Partial](../src/test/soccerCareerCopies.test.tsx) — Preview a Soccer Career archive, file, active career or checkpoint before writing. The preview identifies the format, next decision and score restrictions. A successful format check cannot guarantee every historical item is available.
- [ ] [X117.6](roadmap/december-index.txt#L1789) Test import in sandbox
- [ ] [X117.7](roadmap/december-index.txt#L1790) View missing content · [August D10 L4780](MASTER-BUILD-SPEC-2026-08.md#L4780)

Shared decisions · X117.8 → D84.4

## Soccer Career entry and identity

December [§7](roadmap/december-index.txt#L7) · [§11](roadmap/december-index.txt#L11) · [§19](roadmap/december-index.txt#L19)

August [48 · Soccer Career 2.0](MASTER-BUILD-SPEC-2026-08.md#L1662) · [120 · Player likeness / avatar strategy](MASTER-BUILD-SPEC-2026-08.md#L3191) · [D79 · Era selector](MASTER-BUILD-SPEC-2026-08.md#L6011) · [D118 · User customization (avatar)](MASTER-BUILD-SPEC-2026-08.md#L6632)

### D09 · Origins

- [ ] [D09.1](roadmap/december-index.txt#L92) Start as academy prospect · [August 48 L1667-1671](MASTER-BUILD-SPEC-2026-08.md#L1667-L1671) · [August 48 L1673-1675](MASTER-BUILD-SPEC-2026-08.md#L1673-L1675) · [Partial](../src/test/soccerCareerCreationRoll.test.tsx) — Checked academy placement, scout retries, reduced motion and delayed timers. The original device-specific freeze still needs reproduction.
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
- [ ] [X013.3](roadmap/december-index.txt#L746) Choose hair · [August 3 L121-126](MASTER-BUILD-SPEC-2026-08.md#L121-L126) · [August 4 L168-176](MASTER-BUILD-SPEC-2026-08.md#L168-L176) · [August D118 L6634-6639](MASTER-BUILD-SPEC-2026-08.md#L6634-L6639) · [August P L7627-7632](MASTER-BUILD-SPEC-2026-08.md#L7627-L7632)
- [ ] [X013.4](roadmap/december-index.txt#L747) Set facial hair · [August D118 L6634-6639](MASTER-BUILD-SPEC-2026-08.md#L6634-L6639)
- [ ] [X013.5](roadmap/december-index.txt#L748) Select eyewear
- [ ] [X013.6](roadmap/december-index.txt#L749) Choose accessory side · [August D118 L6640-6644](MASTER-BUILD-SPEC-2026-08.md#L6640-L6644)
- [ ] [X013.7](roadmap/december-index.txt#L750) Rotate preview
- [ ] [X013.8](roadmap/december-index.txt#L751) Restore original look

### X014 · Equipment

Check — Changing teams removes unavailable colors without losing saved choices.

- [ ] [X014.1](roadmap/december-index.txt#L754) Choose boots or shoes · [August D89 L6164-6165](MASTER-BUILD-SPEC-2026-08.md#L6164-L6165)
- [ ] [X014.2](roadmap/december-index.txt#L755) Match team colors
- [ ] [X014.3](roadmap/december-index.txt#L756) Set sleeve length
- [ ] [X014.4](roadmap/december-index.txt#L757) Pick tape style
- [ ] [X014.5](roadmap/december-index.txt#L758) Assign home gear · [August D89 L6164-6165](MASTER-BUILD-SPEC-2026-08.md#L6164-L6165)
- [ ] [X014.6](roadmap/december-index.txt#L759) Set away gear · [August D89 L6164-6165](MASTER-BUILD-SPEC-2026-08.md#L6164-L6165)
- [ ] [X014.7](roadmap/december-index.txt#L760) Preview alternate kit
- [ ] [X014.8](roadmap/december-index.txt#L761) Apply outfit preset

### X015 · Style

Check — Only actions valid for this sport appear.

- [ ] [X015.1](roadmap/december-index.txt#L764) Pick run style
- [ ] [X015.2](roadmap/december-index.txt#L765) Select free-throw routine
- [ ] [X015.3](roadmap/december-index.txt#L766) Choose penalty approach · [Partial](../scripts/qa/soccerOpeningCupBrowser.mjs) — Choose where to aim when selected for the fifth kick in the Community Shield or German Supercup. The saved choice changes conversion odds against the keeper. The same 1–1 match finished 5–3 or 7–8 on penalties in browser tests. A permanent penalty style remains open.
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

December [§7](roadmap/december-index.txt#L7) · [§8](roadmap/december-index.txt#L8)

August [49 · Player development](MASTER-BUILD-SPEC-2026-08.md#L1679) · [106 · Sport-specific difficulty](MASTER-BUILD-SPEC-2026-08.md#L2979) · [D35 · Club Manager player value model](MASTER-BUILD-SPEC-2026-08.md#L5286) · [D69 · Player profile component](MASTER-BUILD-SPEC-2026-08.md#L5868) · [D81 · Youth generation](MASTER-BUILD-SPEC-2026-08.md#L6047)

### D12 · Profile

- [ ] [D12.1](roadmap/december-index.txt#L113) Inspect base skills · [August 39 L1424-1425](MASTER-BUILD-SPEC-2026-08.md#L1424-L1425) · [August D35 L5288-5293](MASTER-BUILD-SPEC-2026-08.md#L5288-L5293) · [Partial](../src/test/soccerCareerCreationRoll.test.tsx) — Soccer Career exposes each skill, the keeper weights and the last recorded development checkpoints. New rolls matched the season formula in 600 academy years. On older saves a morale-only event keeps the stored rating. Outfield positions still share a six-skill average. Distinct role fit and full cross-sport coverage remain open.
- [ ] [D12.2](roadmap/december-index.txt#L114) Open role-specific overall · [August 40 L1452-1453](MASTER-BUILD-SPEC-2026-08.md#L1452-L1453) · [August D23 L4999-5001](MASTER-BUILD-SPEC-2026-08.md#L4999-L5001) · [Partial](../src/test/soccerCareerCreationRoll.test.tsx) — Soccer Career exposes each skill, the keeper weights and the last recorded development checkpoints. New rolls matched the season formula in 600 academy years. On older saves a morale-only event keeps the stored rating. Outfield positions still share a six-skill average. Distinct role fit and full cross-sport coverage remain open.
- [ ] [D12.3](roadmap/december-index.txt#L115) Compare percentile by league
- [ ] [D12.4](roadmap/december-index.txt#L116) Trace weekly changes · [August 6 L275-279](MASTER-BUILD-SPEC-2026-08.md#L275-L279) · [August 39 L1424-1425](MASTER-BUILD-SPEC-2026-08.md#L1424-L1425) · [August 39 L1435-1436](MASTER-BUILD-SPEC-2026-08.md#L1435-L1436) · [August D23 L4999-5001](MASTER-BUILD-SPEC-2026-08.md#L4999-L5001) · [August D23 L5006](MASTER-BUILD-SPEC-2026-08.md#L5006) · [August D35 L5294](MASTER-BUILD-SPEC-2026-08.md#L5294) · [August D35 L5301](MASTER-BUILD-SPEC-2026-08.md#L5301) · [Partial](../src/test/clubManagerPlayerForm.test.tsx) — A Club Manager match report keeps the grade that left the window, temporary form, base and match OVR and before-and-after sale estimates. The squad and match strength use the rolling grades from the third appearance. Review the complete weekly timeline across clubs and other sports. The seeded match audit checks each expired grade, replacement grade and value against the current squad.
- [ ] [D12.5](roadmap/december-index.txt#L117) Separate current fitness · [August 39 L1430](MASTER-BUILD-SPEC-2026-08.md#L1430)
- [ ] [D12.6](roadmap/december-index.txt#L118) View scouting confidence · [August 36 L1377](MASTER-BUILD-SPEC-2026-08.md#L1377) · [August 37 L1388-1390](MASTER-BUILD-SPEC-2026-08.md#L1388-L1390) · [August 37 L1392-1394](MASTER-BUILD-SPEC-2026-08.md#L1392-L1394) · [August 39 L1424-1425](MASTER-BUILD-SPEC-2026-08.md#L1424-L1425)

### D13 · Behavior

- [ ] [D13.1](roadmap/december-index.txt#L120) Inspect shot selection
- [ ] [D13.2](roadmap/december-index.txt#L121) Change passing risk instructions · [August 40 L1457-1458](MASTER-BUILD-SPEC-2026-08.md#L1457-L1458)
- [ ] [D13.3](roadmap/december-index.txt#L122) Review pressing frequency
- [ ] [D13.4](roadmap/december-index.txt#L123) Track weak-side use
- [ ] [D13.5](roadmap/december-index.txt#L124) Compare tendency with success rate
- [ ] [D13.6](roadmap/december-index.txt#L125) Watch role familiarity change

### D14 · Projection

- [ ] [D14.1](roadmap/december-index.txt#L127) See floor and upside ranges · [August 37 L1388-1390](MASTER-BUILD-SPEC-2026-08.md#L1388-L1390) · [August 38 L1410-1415](MASTER-BUILD-SPEC-2026-08.md#L1410-L1415) · [August 48 L1667-1671](MASTER-BUILD-SPEC-2026-08.md#L1667-L1671) · [August 48 L1673-1675](MASTER-BUILD-SPEC-2026-08.md#L1673-L1675) · [August 49 L1694-1699](MASTER-BUILD-SPEC-2026-08.md#L1694-L1699) · [August D80 L6033-6037](MASTER-BUILD-SPEC-2026-08.md#L6033-L6037) · [August D80 L6043](MASTER-BUILD-SPEC-2026-08.md#L6043) · [August D81 L6049-6057](MASTER-BUILD-SPEC-2026-08.md#L6049-L6057) · [August D92 L6215-6216](MASTER-BUILD-SPEC-2026-08.md#L6215-L6216)
- [ ] [D14.2](roadmap/december-index.txt#L128) Compare two development plans · [August 49 L1694-1699](MASTER-BUILD-SPEC-2026-08.md#L1694-L1699) · [August 49 L1700-1702](MASTER-BUILD-SPEC-2026-08.md#L1700-L1702) · [August 57 L1896-1897](MASTER-BUILD-SPEC-2026-08.md#L1896-L1897) · [August 60 L1967-1968](MASTER-BUILD-SPEC-2026-08.md#L1967-L1968) · [August 61 L1992](MASTER-BUILD-SPEC-2026-08.md#L1992)
- [ ] [D14.3](roadmap/december-index.txt#L129) Review age curve · [August 49 L1694-1699](MASTER-BUILD-SPEC-2026-08.md#L1694-L1699) · [August 61 L1992](MASTER-BUILD-SPEC-2026-08.md#L1992)
- [ ] [D14.4](roadmap/december-index.txt#L130) Track injury setbacks · [August 49 L1694-1699](MASTER-BUILD-SPEC-2026-08.md#L1694-L1699) · [August 61 L1992](MASTER-BUILD-SPEC-2026-08.md#L1992) · [August D21 L4961-4965](MASTER-BUILD-SPEC-2026-08.md#L4961-L4965) · [August D85 L6111-6112](MASTER-BUILD-SPEC-2026-08.md#L6111-L6112) · [August D135 L6896-6900](MASTER-BUILD-SPEC-2026-08.md#L6896-L6900) · [Partial](../src/test/clubManagerPotential.test.tsx) — Club Manager staff can revise the development outlook for young first-team players after a sustained run of form or a long injury. Scout notes keep the reason for one season. Full injury histories, other roles and sports remain open.
- [ ] [D14.5](roadmap/december-index.txt#L131) See scout disagreements · [August 37 L1388-1390](MASTER-BUILD-SPEC-2026-08.md#L1388-L1390) · [August 37 L1392-1394](MASTER-BUILD-SPEC-2026-08.md#L1392-L1394)
- [ ] [D14.6](roadmap/december-index.txt#L132) Request second opinion · [August 37 L1392-1394](MASTER-BUILD-SPEC-2026-08.md#L1392-L1394)

### X017 · Attribute ledger

Check — A temporary boost expiring cannot remove earned skill.

- [ ] [X017.1](roadmap/december-index.txt#L784) Open progress to next point
- [ ] [X017.2](roadmap/december-index.txt#L785) Inspect earned source
- [ ] [X017.3](roadmap/december-index.txt#L786) View decay date
- [ ] [X017.4](roadmap/december-index.txt#L787) See ceiling reason · [Partial](../src/test/clubManagerPotential.test.tsx) — Club Manager staff can revise the development outlook for young first-team players after a sustained run of form or a long injury. Scout notes keep the reason for one season. Full injury histories, other roles and sports remain open.
- [ ] [X017.5](roadmap/december-index.txt#L788) Compare trained and natural ability · [Partial](../src/test/soccerOverallBreakdown.test.tsx) — Soccer Career previews a drill against the current skill queue before natural growth. The same award thresholds and caps apply in training. This does not reconstruct how much of a veteran’s ability came from past training.
- [ ] [X017.6](roadmap/december-index.txt#L789) Trace temporary modifiers · [Partial](../src/test/clubManagerPlayerForm.test.tsx) — Recent grades change match OVR and sale prices. Compare the expired grade, new score, underlying rating and match adjustment. Check other modifiers and sports separately.
- [ ] [X017.7](roadmap/december-index.txt#L790) Preview role conversion
- [ ] [X017.8](roadmap/december-index.txt#L791) Compare to own peak

### X019 · Personality

Check — A quiet athlete can earn leadership through repeated actions.

- [ ] [X019.1](roadmap/december-index.txt#L804) Choose preferred leadership style
- [ ] [X019.2](roadmap/december-index.txt#L805) Declare ambition
- [ ] [X019.3](roadmap/december-index.txt#L806) Set loyalty preference · [August 54 L1835-1838](MASTER-BUILD-SPEC-2026-08.md#L1835-L1838)
- [ ] [X019.4](roadmap/december-index.txt#L807) Express willingness to move · [August 54 L1839-1841](MASTER-BUILD-SPEC-2026-08.md#L1839-L1841)
- [ ] [X019.5](roadmap/december-index.txt#L808) Choose response tone
- [ ] [X019.6](roadmap/december-index.txt#L809) Build media comfort
- [ ] [X019.7](roadmap/december-index.txt#L810) Develop discipline
- [ ] [X019.8](roadmap/december-index.txt#L811) Review teammate perception · [August 54 L1819-1822](MASTER-BUILD-SPEC-2026-08.md#L1819-L1822) · [August 54 L1839-1841](MASTER-BUILD-SPEC-2026-08.md#L1839-L1841)

## Skill trees, traits and training

December [§8](roadmap/december-index.txt#L8) · [§9](roadmap/december-index.txt#L9)

August [28 · Manager XP / skill tree](MASTER-BUILD-SPEC-2026-08.md#L1109) · [42 · Position change / training](MASTER-BUILD-SPEC-2026-08.md#L1497) · [50 · Interactive training drills](MASTER-BUILD-SPEC-2026-08.md#L1706)

### D15 · Skill trees

- [ ] [D15.1](roadmap/december-index.txt#L134) Preview prerequisites
- [ ] [D15.2](roadmap/december-index.txt#L135) Queue next node
- [ ] [D15.3](roadmap/december-index.txt#L136) Compare mutually exclusive paths
- [ ] [D15.4](roadmap/december-index.txt#L137) Test a build before committing
- [ ] [D15.5](roadmap/december-index.txt#L138) Refund within stated rules
- [ ] [D15.6](roadmap/december-index.txt#L139) Inspect activation history

### D16 · Traits

- [ ] [D16.1](roadmap/december-index.txt#L141) Earn through qualifying plays
- [ ] [D16.2](roadmap/december-index.txt#L142) Equip a limited active set
- [ ] [D16.3](roadmap/december-index.txt#L143) Review conflicting traits / [X018.4](roadmap/december-index.txt#L797) Inspect incompatibility
- [ ] [D16.4](roadmap/december-index.txt#L144) Inspect cooldown
- [ ] [D16.5](roadmap/december-index.txt#L145) See counters
- [ ] [D16.6](roadmap/december-index.txt#L146) Review why a trait failed

### D17 · Training

- [ ] [D17.1](roadmap/december-index.txt#L148) Split weekly time · [August 49 L1681-1685](MASTER-BUILD-SPEC-2026-08.md#L1681-L1685)
- [ ] [D17.2](roadmap/december-index.txt#L149) Choose individual drill · [August 49 L1681-1685](MASTER-BUILD-SPEC-2026-08.md#L1681-L1685) · [August 49 L1687-1689](MASTER-BUILD-SPEC-2026-08.md#L1687-L1689) · [August 50 L1708-1713](MASTER-BUILD-SPEC-2026-08.md#L1708-L1713) · [August 50 L1715-1719](MASTER-BUILD-SPEC-2026-08.md#L1715-L1719) · [August 50 L1721-1725](MASTER-BUILD-SPEC-2026-08.md#L1721-L1725) · [August 50 L1727-1730](MASTER-BUILD-SPEC-2026-08.md#L1727-L1730) · [August 50 L1732-1736](MASTER-BUILD-SPEC-2026-08.md#L1732-L1736) · [August 50 L1738-1741](MASTER-BUILD-SPEC-2026-08.md#L1738-L1741) · [August 50 L1743-1748](MASTER-BUILD-SPEC-2026-08.md#L1743-L1748) · [August B L4349-4355](MASTER-BUILD-SPEC-2026-08.md#L4349-L4355) · [August D96 L6262-6266](MASTER-BUILD-SPEC-2026-08.md#L6262-L6266) · [August P L7639-7643](MASTER-BUILD-SPEC-2026-08.md#L7639-L7643) · [Partial](../src/test/usCareerFreePractice.test.tsx) — After the season reward, NBA and NFL let players retry all four drills. Soccer Career allows free runs of the four classic drills too. Tests covered another 80-point score, no extra reward, saved career integrity and random draws. MLB and NHL still close the drills. Verify weekly limits and the remaining position-specific drills.
- [ ] [D17.3](roadmap/december-index.txt#L150) Pair with a mentor
- [ ] [D17.4](roadmap/december-index.txt#L151) Switch tactical system
- [ ] [D17.5](roadmap/december-index.txt#L152) Retrain position · [August 42 L1499-1506](MASTER-BUILD-SPEC-2026-08.md#L1499-L1506) · [August 42 L1508-1513](MASTER-BUILD-SPEC-2026-08.md#L1508-L1513) · [August 49 L1687-1689](MASTER-BUILD-SPEC-2026-08.md#L1687-L1689) · [August 54 L1833-1833](MASTER-BUILD-SPEC-2026-08.md#L1833)
- [ ] [D17.6](roadmap/december-index.txt#L153) Schedule lighter return sessions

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
- [ ] [X020.3](roadmap/december-index.txt#L816) Retry practice · [Partial](../src/test/usCareerFreePractice.test.tsx) — After the season reward, NBA and NFL let players retry all four drills. Soccer Career allows free runs of the four classic drills too. Tests covered another 80-point score, no extra reward, saved career integrity and random draws. MLB and NHL still close the drills. Verify weekly limits and the remaining position-specific drills.
- [ ] [X020.4](roadmap/december-index.txt#L817) Record personal best
- [ ] [X020.5](roadmap/december-index.txt#L818) Target weaker side
- [ ] [X020.6](roadmap/december-index.txt#L819) Compare coach recommendations
- [ ] [X020.7](roadmap/december-index.txt#L820) Plan rest between sessions · [August 49 L1681-1685](MASTER-BUILD-SPEC-2026-08.md#L1681-L1685)
- [ ] [X020.8](roadmap/december-index.txt#L821) Save a weekly routine

## Health, recovery and selection

December [§9](roadmap/december-index.txt#L9) · [§11](roadmap/december-index.txt#L11)

August [49 · Player development](MASTER-BUILD-SPEC-2026-08.md#L1679) · [50 · Interactive training drills](MASTER-BUILD-SPEC-2026-08.md#L1706) · [D37 · Player morale system](MASTER-BUILD-SPEC-2026-08.md#L5327)

### D18 · Health

- [ ] [D18.1](roadmap/december-index.txt#L155) Inspect body-region fatigue
- [ ] [D18.2](roadmap/december-index.txt#L156) Request assessment · [August 53 L1800-1800](MASTER-BUILD-SPEC-2026-08.md#L1800)
- [ ] [D18.3](roadmap/december-index.txt#L157) Choose recovery plan · [August 49 L1681-1685](MASTER-BUILD-SPEC-2026-08.md#L1681-L1685)
- [ ] [D18.4](roadmap/december-index.txt#L158) Set minutes limit
- [ ] [D18.5](roadmap/december-index.txt#L159) Review recurrence risk · [August D97 L6293-6296](MASTER-BUILD-SPEC-2026-08.md#L6293-L6296)
- [ ] [D18.6](roadmap/december-index.txt#L160) Delay return without losing the decision

### D19 · Playing time

- [ ] [D19.1](roadmap/december-index.txt#L162) Ask for coach feedback · [August 54 L1819-1822](MASTER-BUILD-SPEC-2026-08.md#L1819-L1822) · [August D37 L5329-5336](MASTER-BUILD-SPEC-2026-08.md#L5329-L5336) · [August D37 L5340-5346](MASTER-BUILD-SPEC-2026-08.md#L5340-L5346) · [August D96 L6262-6266](MASTER-BUILD-SPEC-2026-08.md#L6262-L6266)
- [ ] [D19.2](roadmap/december-index.txt#L163) Challenge for a starting spot · [August 54 L1830-1831](MASTER-BUILD-SPEC-2026-08.md#L1830-L1831) · [August 59 L1949-1951](MASTER-BUILD-SPEC-2026-08.md#L1949-L1951)
- [ ] [D19.3](roadmap/december-index.txt#L164) Negotiate rotation role · [August 54 L1830-1831](MASTER-BUILD-SPEC-2026-08.md#L1830-L1831) · [August D37 L5329-5336](MASTER-BUILD-SPEC-2026-08.md#L5329-L5336) · [August D96 L6262-6266](MASTER-BUILD-SPEC-2026-08.md#L6262-L6266)
- [ ] [D19.4](roadmap/december-index.txt#L165) Request a loan · [August D37 L5340-5346](MASTER-BUILD-SPEC-2026-08.md#L5340-L5346)
- [ ] [D19.5](roadmap/december-index.txt#L166) Contest omission privately · [August 54 L1830-1831](MASTER-BUILD-SPEC-2026-08.md#L1830-L1831) · [August 59 L1949-1951](MASTER-BUILD-SPEC-2026-08.md#L1949-L1951) · [August D37 L5340-5346](MASTER-BUILD-SPEC-2026-08.md#L5340-L5346)
- [ ] [D19.6](roadmap/december-index.txt#L167) Track trust by coach · [August 54 L1819-1822](MASTER-BUILD-SPEC-2026-08.md#L1819-L1822) · [August 54 L1835-1838](MASTER-BUILD-SPEC-2026-08.md#L1835-L1838) · [August D37 L5329-5336](MASTER-BUILD-SPEC-2026-08.md#L5329-L5336)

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

December [§11](roadmap/december-index.txt#L11) · [§14](roadmap/december-index.txt#L14) · [§15](roadmap/december-index.txt#L15)

August [48 · Soccer Career 2.0](MASTER-BUILD-SPEC-2026-08.md#L1662) · [52 · Sponsorships / brand](MASTER-BUILD-SPEC-2026-08.md#L1775) · [56 · International career](MASTER-BUILD-SPEC-2026-08.md#L1862) · [D36 · Player contract system](MASTER-BUILD-SPEC-2026-08.md#L5305)

### D20 · Agent

- [ ] [D20.1](roadmap/december-index.txt#L169) Set preferred destinations
- [ ] [D20.2](roadmap/december-index.txt#L170) Exclude rival clubs
- [ ] [D20.3](roadmap/december-index.txt#L171) Choose salary or minutes priority · [August B L4349-4355](MASTER-BUILD-SPEC-2026-08.md#L4349-L4355) · [August D37 L5329-5336](MASTER-BUILD-SPEC-2026-08.md#L5329-L5336)
- [ ] [D20.4](roadmap/december-index.txt#L172) Seek competing bids · [August D96 L6267-6269](MASTER-BUILD-SPEC-2026-08.md#L6267-L6269)
- [ ] [D20.5](roadmap/december-index.txt#L173) Change representative
- [ ] [D20.6](roadmap/december-index.txt#L174) Review commission · [August D36 L5318](MASTER-BUILD-SPEC-2026-08.md#L5318)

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

- [ ] [X023.1](roadmap/december-index.txt#L844) Set minimum role · [August 35 L1342-1346](MASTER-BUILD-SPEC-2026-08.md#L1342-L1346) · [August 144 L3622-3625](MASTER-BUILD-SPEC-2026-08.md#L3622-L3625) · [August D36 L5315](MASTER-BUILD-SPEC-2026-08.md#L5315)
- [ ] [X023.2](roadmap/december-index.txt#L845) Prioritize family location · [August 144 L3622-3625](MASTER-BUILD-SPEC-2026-08.md#L3622-L3625)
- [ ] [X023.3](roadmap/december-index.txt#L846) Ask for exit clause · [August D36 L5316-5317](MASTER-BUILD-SPEC-2026-08.md#L5316-L5317)
- [ ] [X023.4](roadmap/december-index.txt#L847) Check offer tax assumptions in game · [August 144 L3622-3625](MASTER-BUILD-SPEC-2026-08.md#L3622-L3625)
- [ ] [X023.5](roadmap/december-index.txt#L848) Compare bonus likelihood · [August 35 L1347-1352](MASTER-BUILD-SPEC-2026-08.md#L1347-L1352) · [August 144 L3622-3625](MASTER-BUILD-SPEC-2026-08.md#L3622-L3625) · [August D36 L5310-5314](MASTER-BUILD-SPEC-2026-08.md#L5310-L5314)
- [ ] [X023.6](roadmap/december-index.txt#L849) Seek shorter term · [August 35 L1342-1346](MASTER-BUILD-SPEC-2026-08.md#L1342-L1346)
- [ ] [X023.7](roadmap/december-index.txt#L850) Request response extension · [August D33 L5259-5264](MASTER-BUILD-SPEC-2026-08.md#L5259-L5264)
- [ ] [X023.8](roadmap/december-index.txt#L851) Reject all offers

## International careers and call-ups

December [§19](roadmap/december-index.txt#L19)

August [56 · International career](MASTER-BUILD-SPEC-2026-08.md#L1862) · [114 · World Cup / event-specific games](MASTER-BUILD-SPEC-2026-08.md#L3099)

### D21 · National team

- [ ] [D21.1](roadmap/december-index.txt#L176) Check eligibility · [August 56 L1864-1865](MASTER-BUILD-SPEC-2026-08.md#L1864-L1865) · [Partial](../src/test/soccerTournamentRoutes.test.tsx) — The first senior call-up preview uses the selection age window and the club tier in the career. Retirement and full seasons away have distinct messages. Youth call-ups remain separate. Verify dual eligibility and national-team restrictions across the other careers.
- [ ] [D21.2](roadmap/december-index.txt#L177) Track selection bubble · [August 56 L1868](MASTER-BUILD-SPEC-2026-08.md#L1868) · [Partial](../src/components/soccer-career/TournamentRoutes.tsx) — A squad preview compares projected selection scores with the possible cutoff range in the player’s position group. Test other club goal and rating totals without drawing a new squad. Actual form, captaincy and age still determine final selection. Check player movement through longer international windows and across sports.
- [ ] [D21.3](roadmap/december-index.txt#L178) Accept a call-up · [August 56 L1866](MASTER-BUILD-SPEC-2026-08.md#L1866) · [August B L4356-4363](MASTER-BUILD-SPEC-2026-08.md#L4356-L4363) · [August D85 L6115](MASTER-BUILD-SPEC-2026-08.md#L6115)
- [ ] [D21.4](roadmap/december-index.txt#L179) Manage club conflict · [August D85 L6115](MASTER-BUILD-SPEC-2026-08.md#L6115)
- [ ] [D21.5](roadmap/december-index.txt#L180) Review tournament squad · [August 56 L1866](MASTER-BUILD-SPEC-2026-08.md#L1866) · [August 56 L1867](MASTER-BUILD-SPEC-2026-08.md#L1867) · [Partial](../src/test/soccerTournamentRoutes.test.tsx) — A missed qualifying group, a squad omission, an unused player and an unavailable player now have separate explanations. A full season away still records international finals without adding a cap or a trophy. Verify calendar overlaps and histories for all national competitions and eras.
- [ ] [D21.6](roadmap/december-index.txt#L181) Retire from international play · [August 56 L1870](MASTER-BUILD-SPEC-2026-08.md#L1870) · [Partial](../scripts/simInternational.mjs) — All 54 retired players who declined returns and nationality changes earned zero new caps. In 160 separate World Cup pairs, retirees retained their existing 20 caps and earned no further awards. Check mid-career retirement and return on older saves.

### X033 · International

Check — Call-up overlap never creates two appearances at the same time.

- [ ] [X033.1](roadmap/december-index.txt#L944) Choose eligible association
- [ ] [X033.2](roadmap/december-index.txt#L945) Inspect commitment implications
- [ ] [X033.3](roadmap/december-index.txt#L946) Watch provisional squad · [August 56 L1868](MASTER-BUILD-SPEC-2026-08.md#L1868)
- [ ] [X033.4](roadmap/december-index.txt#L947) Select injury replacement
- [ ] [X033.5](roadmap/december-index.txt#L948) Manage travel fatigue
- [ ] [X033.6](roadmap/december-index.txt#L949) Call dual-national prospect
- [ ] [X033.7](roadmap/december-index.txt#L950) Track qualification · [August 56 L1867](MASTER-BUILD-SPEC-2026-08.md#L1867) · [Partial](../src/test/soccerTournamentRoutes.test.tsx) — A missed qualifying group, a squad omission, an unused player and an unavailable player now have separate explanations. A full season away still records international finals without adding a cap or a trophy. Verify calendar overlaps and histories for all national competitions and eras.
- [ ] [X033.8](roadmap/december-index.txt#L951) Review separate national records · [August 56 L1864-1865](MASTER-BUILD-SPEC-2026-08.md#L1864-L1865) · [August 56 L1869](MASTER-BUILD-SPEC-2026-08.md#L1869) · [August 56 L1870](MASTER-BUILD-SPEC-2026-08.md#L1870) · [August D90 L6175-6182](MASTER-BUILD-SPEC-2026-08.md#L6175-L6182) · [Partial](../src/components/soccer-career/InternationalPanel.tsx) — Tournament history retains appearances, goals, available assists and individual honors for each edition. Check all national records and the retirement summary across long careers and transfers.

## Awards, record books and retirement

December [§11](roadmap/december-index.txt#L11) · [§19](roadmap/december-index.txt#L19)

August [48 · Soccer Career 2.0](MASTER-BUILD-SPEC-2026-08.md#L1662) · [137 · DoUKnowBall Hall of Fame](MASTER-BUILD-SPEC-2026-08.md#L3525) · [D84 · Career retirement](MASTER-BUILD-SPEC-2026-08.md#L6086) · [D90 · Player career legacy](MASTER-BUILD-SPEC-2026-08.md#L6173)

### D22 · Legacy

- [ ] [D22.1](roadmap/december-index.txt#L183) Compare award races · [August 53 L1801-1802](MASTER-BUILD-SPEC-2026-08.md#L1801-L1802) · [August D41 L5422-5424](MASTER-BUILD-SPEC-2026-08.md#L5422-L5424) · [August D98 L6312-6314](MASTER-BUILD-SPEC-2026-08.md#L6312-L6314) · [Partial](../src/test/internationalPanelTruth.test.tsx) — Soccer Career shows the rival tally and ties on international result cards. New tournament history records ties, winning margins and the recorded awards. No missing scores are inferred. Other scoring races remain open. Completed votes can be compared with all finalists and tested against a projected goal or assist increase. A live in-season race still needs separate verification.
- [ ] [D22.2](roadmap/december-index.txt#L184) Inspect voting rationale · [August 55 L1857-1858](MASTER-BUILD-SPEC-2026-08.md#L1857-L1858) · [Partial](../scripts/qa/soccerBallotRanking.mjs) — The live ceremony and saved votes compare each finalist by points for performance, titles and any Standard adjustment. A six-club simulation tests 720 votes before and after dismissal. A separate tournament check covers concurrent international titles and other clubs winning extra cups. Review balance across club levels and ability ranges. In 6,718 comparisons, the minimum extra goals and assists suggested by the review beat the chosen finalist. One fewer failed every time an increase was necessary.
- [ ] [D22.3](roadmap/december-index.txt#L185) Track records within reach
- [ ] [D22.4](roadmap/december-index.txt#L186) Save career highlights · [August B L4356-4363](MASTER-BUILD-SPEC-2026-08.md#L4356-L4363) · [August D90 L6183-6187](MASTER-BUILD-SPEC-2026-08.md#L6183-L6187) · [August D97 L6293-6296](MASTER-BUILD-SPEC-2026-08.md#L6293-L6296)
- [ ] [D22.5](roadmap/december-index.txt#L187) Retire into coaching · [Partial](../src/test/usCareerReports1569.test.tsx) — After a completed season, MLB players can retire from the hub, an extension offer or free agency. Cancelling preserves the offer. Confirming records the last year, keeps the season and opens coaching after reload. Check more sports and the subsequent coaching career separately.
- [ ] [D22.6](roadmap/december-index.txt#L188) Face a former teammate

### D44 · History

- [ ] [D44.1](roadmap/december-index.txt#L337) Review winners across leagues
- [ ] [D44.2](roadmap/december-index.txt#L338) Trace a draft class · [August 58 L1912-1918](MASTER-BUILD-SPEC-2026-08.md#L1912-L1918)
- [ ] [D44.3](roadmap/december-index.txt#L339) Open trade transaction tree
- [ ] [D44.4](roadmap/december-index.txt#L340) Compare franchise eras · [August 6 L295-301](MASTER-BUILD-SPEC-2026-08.md#L295-L301) · [August 6 L302-308](MASTER-BUILD-SPEC-2026-08.md#L302-L308)
- [ ] [D44.5](roadmap/december-index.txt#L341) Inspect retired numbers · [August 60 L1972-1973](MASTER-BUILD-SPEC-2026-08.md#L1972-L1973)
- [ ] [D44.6](roadmap/december-index.txt#L342) Find previous head-to-head games

### D46 · Offseason

- [ ] [D46.1](roadmap/december-index.txt#L351) Review awards before rollover · [August 60 L1972-1973](MASTER-BUILD-SPEC-2026-08.md#L1972-L1973) · [August D99 L6332-6333](MASTER-BUILD-SPEC-2026-08.md#L6332-L6333) · [Partial](../src/test/clubManagerWorldCoach.test.tsx) — Review the world coaching honour, standings and points before rollover. Check the personal XP award, saved standings and archive after the summer. Other sports and complete appointment histories remain.
- [ ] [D46.2](roadmap/december-index.txt#L352) Vote on eligible rules
- [ ] [D46.3](roadmap/december-index.txt#L353) Inspect retirements · [August 60 L1972-1973](MASTER-BUILD-SPEC-2026-08.md#L1972-L1973) · [August D21 L4966-4967](MASTER-BUILD-SPEC-2026-08.md#L4966-L4967) · [August D84 L6088-6094](MASTER-BUILD-SPEC-2026-08.md#L6088-L6094) · [August D135 L6896-6900](MASTER-BUILD-SPEC-2026-08.md#L6896-L6900) · [Partial](../src/test/clubManagerVeteran.test.tsx) — Club Manager distinguishes retirement, contract expiry and departures from the simulated leagues. Search keeps older retirement names without inventing dates. A paid agreement can delay retirement at the same club for one summer. Check AI, other sports, health decisions and complete season records.
- [ ] [D46.4](roadmap/december-index.txt#L354) Follow coaching vacancies
- [ ] [D46.5](roadmap/december-index.txt#L355) Review expiring deals / [X030.1](roadmap/december-index.txt#L914) Track expiring deals · [August D35 L5288-5293](MASTER-BUILD-SPEC-2026-08.md#L5288-L5293) · [August D135 L6896-6900](MASTER-BUILD-SPEC-2026-08.md#L6896-L6900) · [Partial](../src/lib/clubManagerReportAge.test.ts) — At the end of the season, review each expiring contract. A 2010 Barcelona simulation kept Messi after renewal. His unrenewed contract led to free agency at age 23. Check other sports and negotiation paths.
- [ ] [D46.6](roadmap/december-index.txt#L356) Confirm next-season entry · [August D135 L6890-6895](MASTER-BUILD-SPEC-2026-08.md#L6890-L6895) · [August D156 L7191-7193](MASTER-BUILD-SPEC-2026-08.md#L7191-L7193)

### X024 · Retirement

Check — The player can retire injured without blocking the world.

- [ ] [X024.1](roadmap/december-index.txt#L854) Announce final year · [August D84 L6088-6094](MASTER-BUILD-SPEC-2026-08.md#L6088-L6094)
- [ ] [X024.2](roadmap/december-index.txt#L855) Keep decision private
- [ ] [X024.3](roadmap/december-index.txt#L856) Plan farewell appearance
- [ ] [X024.4](roadmap/december-index.txt#L857) Review milestone reel · [August D84 L6096-6100](MASTER-BUILD-SPEC-2026-08.md#L6096-L6100)
- [ ] [X024.5](roadmap/december-index.txt#L858) Select testimonial opponent
- [ ] [X024.6](roadmap/december-index.txt#L859) Preserve number history
- [ ] [X024.7](roadmap/december-index.txt#L860) Nominate successor
- [ ] [X024.8](roadmap/december-index.txt#L861) Export career summary · [August D84 L6096-6100](MASTER-BUILD-SPEC-2026-08.md#L6096-L6100) · [August D90 L6175-6182](MASTER-BUILD-SPEC-2026-08.md#L6175-L6182) · [August D90 L6183-6187](MASTER-BUILD-SPEC-2026-08.md#L6183-L6187)

### X034 · Awards and records

Check — Changing controlled league alone does not change the winner.

- [ ] [X034.1](roadmap/december-index.txt#L954) Inspect shortlist · [Partial](../scripts/qa/soccerBallotRanking.mjs) — The live ceremony and saved votes compare each finalist by points for performance, titles and any Standard adjustment. A six-club simulation tests 720 votes before and after dismissal. A separate tournament check covers concurrent international titles and other clubs winning extra cups. Review balance across club levels and ability ranges. In 6,718 comparisons, the minimum extra goals and assists suggested by the review beat the chosen finalist. One fewer failed every time an increase was necessary.
- [ ] [X034.2](roadmap/december-index.txt#L955) Check qualifying dates
- [ ] [X034.3](roadmap/december-index.txt#L956) Compare league strength
- [ ] [X034.4](roadmap/december-index.txt#L957) Review keeper candidates
- [ ] [X034.5](roadmap/december-index.txt#L958) See teammate vote split
- [ ] [X034.6](roadmap/december-index.txt#L959) Inspect award history · [August D84 L6096-6100](MASTER-BUILD-SPEC-2026-08.md#L6096-L6100) · [August D90 L6175-6182](MASTER-BUILD-SPEC-2026-08.md#L6175-L6182) · [August I L7449-7454](MASTER-BUILD-SPEC-2026-08.md#L7449-L7454) · [Partial](../src/test/soccerBallonHistory.test.tsx) — The Soccer Career Trophy Cabinet preserves completed votes for winners, other finalists and missed shortlists. Old results stay intact without inventing missing nominees. Tests include 31 seasons and both save formats. In 96 careers all 1,825 ballots and ten finalists per ballot matched after a compact save and reload. A separate score calculation verified 720 votes including 29 fourth places. All six players who led every rival in goals, assists and title count won. Reconcile the other awards and retirement totals. Players can test extra goals and assists while holding position score and honours fixed. All 6,718 finalist comparisons produced the smallest whole increase needed to lead, including ties and role scores. No projection changes the saved finish. In NBA, NFL, MLB and NHL My Career, open a season in Career Log to see its saved awards and team result together when the overview fits. Check active and retired careers.
- [ ] [X034.7](roadmap/december-index.txt#L960) Track golden boot ties · [August 56 L1867](MASTER-BUILD-SPEC-2026-08.md#L1867) · [Partial](../src/test/internationalPanelTruth.test.tsx) — Soccer Career shows the rival tally and ties on international result cards. New tournament history records ties, winning margins and the recorded awards. No missing scores are inferred. Other scoring races remain open. Completed votes can be compared with all finalists and tested against a projected goal or assist increase. A live in-season race still needs separate verification.
- [ ] [X034.8](roadmap/december-index.txt#L961) Review club world tournament scorers

## Live match decisions and feedback

December [§10](roadmap/december-index.txt#L10) · [§19](roadmap/december-index.txt#L19) · [§26](roadmap/december-index.txt#L26)

August [43 · Match center](MASTER-BUILD-SPEC-2026-08.md#L1517) · [44 · Live match presentation](MASTER-BUILD-SPEC-2026-08.md#L1551) · [45 · Event timeline](MASTER-BUILD-SPEC-2026-08.md#L1577) · [82 · Interactive sports arcade engine](MASTER-BUILD-SPEC-2026-08.md#L2470) · [D23 · Match Simulation Model](MASTER-BUILD-SPEC-2026-08.md#L4997) · [D24 · Event Probability Model](MASTER-BUILD-SPEC-2026-08.md#L5027) · [D25 · Match Presentation Engine](MASTER-BUILD-SPEC-2026-08.md#L5043) · [D26 · Match Event Types](MASTER-BUILD-SPEC-2026-08.md#L5060) · [D27 · Soccer Match Animation V1](MASTER-BUILD-SPEC-2026-08.md#L5144) · [D28 · Soccer Match Animation V2](MASTER-BUILD-SPEC-2026-08.md#L5165) · [D29 · Soccer Match Animation V3](MASTER-BUILD-SPEC-2026-08.md#L5179) · [D67 · Match center mobile](MASTER-BUILD-SPEC-2026-08.md#L5842)

### D39 · Pregame

- [ ] [D39.1](roadmap/december-index.txt#L302) Preview rival history · [August 55 L1847-1850](MASTER-BUILD-SPEC-2026-08.md#L1847-L1850) · [August 55 L1852-1856](MASTER-BUILD-SPEC-2026-08.md#L1852-L1856) · [August 57 L1891-1892](MASTER-BUILD-SPEC-2026-08.md#L1891-L1892) · [August 57 L1899-1904](MASTER-BUILD-SPEC-2026-08.md#L1899-L1904)
- [ ] [D39.2](roadmap/december-index.txt#L303) Check weather · [August D23 L5007-5009](MASTER-BUILD-SPEC-2026-08.md#L5007-L5009)
- [ ] [D39.3](roadmap/december-index.txt#L304) Compare projected starters
- [ ] [D39.4](roadmap/december-index.txt#L305) Highlight key duel
- [ ] [D39.5](roadmap/december-index.txt#L306) Choose risk appetite · [Partial](../scripts/qa/clubManagerSummerCupAudit.mjs) — Choose a matched or top-seeded preseason field with different prize risks, then choose tactics before each neutral match. Switching from defensive to attacking changed the semifinal winner in 198 of 720 paired draws. The other semifinal stayed identical. Other sports and full-season risk decisions need separate review.
- [ ] [D39.6](roadmap/december-index.txt#L307) Select simulation speed · [August 43 L1519-1526](MASTER-BUILD-SPEC-2026-08.md#L1519-L1526) · [Partial](../src/test/soccerCareerLiveMatch.test.tsx) — Choose Play 90 minutes in a played Premier League or modern Championship match in Soccer Career. Switch between 1×, 2× and 4×, pause and jump to an event. Confirm at full time. Test the other competitions and sports.

### D40 · Live play

- [ ] [D40.1](roadmap/december-index.txt#L309) Pause on any event · [August 43 L1528-1531](MASTER-BUILD-SPEC-2026-08.md#L1528-L1531) · [August D26 L5062-5082](MASTER-BUILD-SPEC-2026-08.md#L5062-L5082) · [August D26 L5084-5096](MASTER-BUILD-SPEC-2026-08.md#L5084-L5096) · [August D26 L5098-5113](MASTER-BUILD-SPEC-2026-08.md#L5098-L5113) · [August D26 L5115-5126](MASTER-BUILD-SPEC-2026-08.md#L5115-L5126) · [August D26 L5128-5138](MASTER-BUILD-SPEC-2026-08.md#L5128-L5138) · [Partial](../src/test/soccerEventSteps.test.tsx) — Soccer Career league playback can start paused. Step to the next event minute, stopping before an unresolved decision. The same minute can contain several events. Play 90 minutes also waits for a half-time restart and saves each decision before play continues. Check more competitions and sports.
- [ ] [D40.2](roadmap/december-index.txt#L310) Queue substitutions · [August 41 L1476-1479](MASTER-BUILD-SPEC-2026-08.md#L1476-L1479) · [August 41 L1481-1485](MASTER-BUILD-SPEC-2026-08.md#L1481-L1485) · [August 43 L1528-1531](MASTER-BUILD-SPEC-2026-08.md#L1528-L1531) · [August D67 L5844-5850](MASTER-BUILD-SPEC-2026-08.md#L5844-L5850)
- [ ] [D40.3](roadmap/december-index.txt#L311) Adjust tempo · [August 3 L134-140](MASTER-BUILD-SPEC-2026-08.md#L134-L140) · [August 43 L1528-1531](MASTER-BUILD-SPEC-2026-08.md#L1528-L1531) · [August D23 L5002-5005](MASTER-BUILD-SPEC-2026-08.md#L5002-L5005) · [August D24 L5029-5036](MASTER-BUILD-SPEC-2026-08.md#L5029-L5036) · [August D158 L7227-7233](MASTER-BUILD-SPEC-2026-08.md#L7227-L7233) · [August P L7639-7643](MASTER-BUILD-SPEC-2026-08.md#L7639-L7643)
- [ ] [D40.4](roadmap/december-index.txt#L312) Change shape · [August 43 L1528-1531](MASTER-BUILD-SPEC-2026-08.md#L1528-L1531) · [August D23 L5002-5005](MASTER-BUILD-SPEC-2026-08.md#L5002-L5005)
- [ ] [D40.5](roadmap/december-index.txt#L313) Inspect live stats · [August 43 L1533-1547](MASTER-BUILD-SPEC-2026-08.md#L1533-L1547) · [August D23 L5011-5016](MASTER-BUILD-SPEC-2026-08.md#L5011-L5016) · [August D23 L5017-5021](MASTER-BUILD-SPEC-2026-08.md#L5017-L5021) · [August D25 L5045-5056](MASTER-BUILD-SPEC-2026-08.md#L5045-L5056) · [August D67 L5844-5850](MASTER-BUILD-SPEC-2026-08.md#L5844-L5850) · [Partial](../src/test/soccerLiveRating.test.tsx) — In Soccer Career league replay, Your stats tracks minutes, goals, assists, cards, own goals and the score during the appearance. Play 90 minutes uses on-pitch events, decisions and eligible clean sheets to rate the player. Shot and possession data, cup playback and other sports remain open.
- [ ] [D40.6](roadmap/december-index.txt#L314) Jump to next key moment · [August 44 L1573](MASTER-BUILD-SPEC-2026-08.md#L1573) · [August D67 L5844-5850](MASTER-BUILD-SPEC-2026-08.md#L5844-L5850) · [Partial](../src/test/soccerEventSteps.test.tsx) — Soccer Career league playback can start paused. Step to the next event minute, stopping before an unresolved decision. The same minute can contain several events. Play 90 minutes also waits for a half-time restart and saves each decision before play continues. Check more competitions and sports.

### D41 · Clutch moments

- [ ] [D41.1](roadmap/december-index.txt#L316) Choose a penalty taker
- [ ] [D41.2](roadmap/december-index.txt#L317) Call timeout
- [ ] [D41.3](roadmap/december-index.txt#L318) Challenge a decision where legal
- [ ] [D41.4](roadmap/december-index.txt#L319) Pull a goalie
- [ ] [D41.5](roadmap/december-index.txt#L320) Go for two
- [ ] [D41.6](roadmap/december-index.txt#L321) Take a last shot

### D42 · Recap

- [ ] [D42.1](roadmap/december-index.txt#L323) Replay event sequence · [August 43 L1519-1526](MASTER-BUILD-SPEC-2026-08.md#L1519-L1526) · [August 44 L1559-1571](MASTER-BUILD-SPEC-2026-08.md#L1559-L1571) · [August 45 L1579-1588](MASTER-BUILD-SPEC-2026-08.md#L1579-L1588) · [August D22 L4982-4988](MASTER-BUILD-SPEC-2026-08.md#L4982-L4988) · [August D23 L5017-5021](MASTER-BUILD-SPEC-2026-08.md#L5017-L5021) · [August D25 L5045-5056](MASTER-BUILD-SPEC-2026-08.md#L5045-L5056) · [August D26 L5062-5082](MASTER-BUILD-SPEC-2026-08.md#L5062-L5082) · [August D26 L5084-5096](MASTER-BUILD-SPEC-2026-08.md#L5084-L5096) · [August D26 L5098-5113](MASTER-BUILD-SPEC-2026-08.md#L5098-L5113) · [August D26 L5115-5126](MASTER-BUILD-SPEC-2026-08.md#L5115-L5126) · [August D26 L5128-5138](MASTER-BUILD-SPEC-2026-08.md#L5128-L5138) · [August D41 L5411-5416](MASTER-BUILD-SPEC-2026-08.md#L5411-L5416) · [Partial](../src/test/refereeCareer.test.ts) — Referee Career reconstructs an ordered match notebook from saved decisions. Compare selected and expected calls, goals, converted and missed penalties and the impact of a red card. Soccer Career also reconstructs the two opening shootouts from saved match data. Other sports and full match simulations need their own reviews.
- [ ] [D42.2](roadmap/december-index.txt#L324) Compare expected and actual outcomes · [August D23 L5023](MASTER-BUILD-SPEC-2026-08.md#L5023) · [Partial](../src/test/refereeCareer.test.ts) — Referee Career reconstructs an ordered match notebook from saved decisions. Compare selected and expected calls, goals, converted and missed penalties and the impact of a red card. Soccer Career also reconstructs the two opening shootouts from saved match data. Other sports and full match simulations need their own reviews.
- [ ] [D42.3](roadmap/december-index.txt#L325) Open scoring breakdown · [August D23 L5011-5016](MASTER-BUILD-SPEC-2026-08.md#L5011-L5016) · [Partial](../scripts/qa/liveLeagueBrowser.mjs) — In Soccer Career, compare the final live score, goals and assists with the saved fixture after reloading. Open the match rating to review your choices. Verify shot totals, possession and corners separately.
- [ ] [D42.4](roadmap/december-index.txt#L326) Inspect substitutions · [August 45 L1579-1588](MASTER-BUILD-SPEC-2026-08.md#L1579-L1588) · [August D23 L5017-5021](MASTER-BUILD-SPEC-2026-08.md#L5017-L5021)
- [ ] [D42.5](roadmap/december-index.txt#L327) Read coach notes · [August D41 L5422-5424](MASTER-BUILD-SPEC-2026-08.md#L5422-L5424)
- [ ] [D42.6](roadmap/december-index.txt#L328) Bookmark turning points

### X009 · Match presentation

Check — Changing presentation consumes no gameplay randomness.

- [ ] [X009.1](roadmap/december-index.txt#L704) Choose home commentary
- [ ] [X009.2](roadmap/december-index.txt#L705) Choose neutral text
- [ ] [X009.3](roadmap/december-index.txt#L706) Hide live odds
- [ ] [X009.4](roadmap/december-index.txt#L707) Minimize score ticker
- [ ] [X009.5](roadmap/december-index.txt#L708) Expand substitutions
- [ ] [X009.6](roadmap/december-index.txt#L709) Toggle event icons
- [ ] [X009.7](roadmap/december-index.txt#L710) Change clock format · [August 45 L1590-1594](MASTER-BUILD-SPEC-2026-08.md#L1590-L1594)
- [ ] [X009.8](roadmap/december-index.txt#L711) Skip walkout

## Club Manager appointments, objectives and job security

December [§12](roadmap/december-index.txt#L12) · [§16](roadmap/december-index.txt#L16) · [§19](roadmap/december-index.txt#L19)

August [25 · Club Manager 2.0 flagship pillars](MASTER-BUILD-SPEC-2026-08.md#L1012) · [27 · Club Manager manager attributes](MASTER-BUILD-SPEC-2026-08.md#L1085) · [30 · Club Manager board objectives](MASTER-BUILD-SPEC-2026-08.md#L1175) · [31 · Fan / board / player sentiment](MASTER-BUILD-SPEC-2026-08.md#L1210) · [D30 · Club Manager Home Screen](MASTER-BUILD-SPEC-2026-08.md#L5193) · [D39 · Board model](MASTER-BUILD-SPEC-2026-08.md#L5371) · [D40 · Sacking system](MASTER-BUILD-SPEC-2026-08.md#L5391) · [D83 · Manager market](MASTER-BUILD-SPEC-2026-08.md#L6073)

### D03 · New world

- [ ] [D03.1](roadmap/december-index.txt#L50) Pick era and rules edition · [August 6 L326-333](MASTER-BUILD-SPEC-2026-08.md#L326-L333) · [August 6 L334-337](MASTER-BUILD-SPEC-2026-08.md#L334-L337) · [August 26 L1044-1045](MASTER-BUILD-SPEC-2026-08.md#L1044-L1045) · [August 117 L3140-3145](MASTER-BUILD-SPEC-2026-08.md#L3140-L3145) · [August 117 L3146-3149](MASTER-BUILD-SPEC-2026-08.md#L3146-L3149) · [August 117 L3151](MASTER-BUILD-SPEC-2026-08.md#L3151) · [August 155 L3758-3763](MASTER-BUILD-SPEC-2026-08.md#L3758-L3763) · [August D1 L4489-4493](MASTER-BUILD-SPEC-2026-08.md#L4489-L4493) · [August D20 L4947-4950](MASTER-BUILD-SPEC-2026-08.md#L4947-L4950) · [August D20 L4952-4955](MASTER-BUILD-SPEC-2026-08.md#L4952-L4955) · [August D74 L5948](MASTER-BUILD-SPEC-2026-08.md#L5948) · [August D76 L5973](MASTER-BUILD-SPEC-2026-08.md#L5973) · [August D79 L6013-6022](MASTER-BUILD-SPEC-2026-08.md#L6013-L6022) · [August D79 L6024-6027](MASTER-BUILD-SPEC-2026-08.md#L6024-L6027) · [August D136 L6914-6918](MASTER-BUILD-SPEC-2026-08.md#L6914-L6918) · [August D136 L6920-6927](MASTER-BUILD-SPEC-2026-08.md#L6920-L6927) · [Partial](../src/test/clubManagerArrivalSummers.test.ts) — Rollover tests from all four historical starting editions retain distinct arrival classes through 2024. The current edition stays outside this option. Verify historical rules independently, including qualification, competition formats and club moves.
- [ ] [D03.2](roadmap/december-index.txt#L51) Choose club or accept a job offer · [August 26 L1046](MASTER-BUILD-SPEC-2026-08.md#L1046) · [August 26 L1060](MASTER-BUILD-SPEC-2026-08.md#L1060) · [August 56 L1872-1873](MASTER-BUILD-SPEC-2026-08.md#L1872-L1873) · [Partial](../src/test/clubManagerWorldEditorPage.test.tsx) — Take a job with a moved club in the current edition and in 2015. Check the saved league and the unchanged draft when visiting another era. Other modes and full job offer choices remain.
- [ ] [D03.3](roadmap/december-index.txt#L52) Preview difficulty and board demands · [August 26 L1052-1053](MASTER-BUILD-SPEC-2026-08.md#L1052-L1053) · [August 26 L1054-1055](MASTER-BUILD-SPEC-2026-08.md#L1054-L1055) · [August 26 L1056-1058](MASTER-BUILD-SPEC-2026-08.md#L1056-L1058) · [August 30 L1194-1198](MASTER-BUILD-SPEC-2026-08.md#L1194-L1198) · [August D151 L7134-7142](MASTER-BUILD-SPEC-2026-08.md#L7134-L7142)
- [ ] [D03.4](roadmap/december-index.txt#L53) Select simulated leagues · [August D21 L4973-4976](MASTER-BUILD-SPEC-2026-08.md#L4973-L4976)
- [ ] [D03.5](roadmap/december-index.txt#L54) Name the save · [August D57 L5672-5676](MASTER-BUILD-SPEC-2026-08.md#L5672-L5676)
- [ ] [D03.6](roadmap/december-index.txt#L55) Copy the world seed · [August D22 L4982-4988](MASTER-BUILD-SPEC-2026-08.md#L4982-L4988)

### D27 · Board

- [ ] [D27.1](roadmap/december-index.txt#L218) Negotiate season objectives · [August 3 L121-126](MASTER-BUILD-SPEC-2026-08.md#L121-L126) · [August 28 L1111-1116](MASTER-BUILD-SPEC-2026-08.md#L1111-L1116) · [August 30 L1177-1182](MASTER-BUILD-SPEC-2026-08.md#L1177-L1182) · [August 30 L1183-1185](MASTER-BUILD-SPEC-2026-08.md#L1183-L1185) · [August 30 L1186-1192](MASTER-BUILD-SPEC-2026-08.md#L1186-L1192) · [August 30 L1194-1198](MASTER-BUILD-SPEC-2026-08.md#L1194-L1198) · [August 30 L1200-1203](MASTER-BUILD-SPEC-2026-08.md#L1200-L1203) · [August 30 L1204-1206](MASTER-BUILD-SPEC-2026-08.md#L1204-L1206) · [August 59 L1945-1946](MASTER-BUILD-SPEC-2026-08.md#L1945-L1946) · [August 78 L2371-2378](MASTER-BUILD-SPEC-2026-08.md#L2371-L2378) · [August B L4331-4338](MASTER-BUILD-SPEC-2026-08.md#L4331-L4338) · [August D1 L4518-4522](MASTER-BUILD-SPEC-2026-08.md#L4518-L4522) · [August D30 L5201-5206](MASTER-BUILD-SPEC-2026-08.md#L5201-L5206) · [August D39 L5376-5380](MASTER-BUILD-SPEC-2026-08.md#L5376-L5380) · [August P L7633-7638](MASTER-BUILD-SPEC-2026-08.md#L7633-L7638)
- [ ] [D27.2](roadmap/december-index.txt#L219) Explain a missed goal · [August 30 L1200-1203](MASTER-BUILD-SPEC-2026-08.md#L1200-L1203) · [August 30 L1204-1206](MASTER-BUILD-SPEC-2026-08.md#L1204-L1206) · [August 79 L2396-2400](MASTER-BUILD-SPEC-2026-08.md#L2396-L2400) · [August 125 L3326-3330](MASTER-BUILD-SPEC-2026-08.md#L3326-L3330) · [August 166 L3987-3992](MASTER-BUILD-SPEC-2026-08.md#L3987-L3992) · [August D39 L5376-5380](MASTER-BUILD-SPEC-2026-08.md#L5376-L5380) · [August D40 L5393-5399](MASTER-BUILD-SPEC-2026-08.md#L5393-L5399) · [August D148 L7094-7102](MASTER-BUILD-SPEC-2026-08.md#L7094-L7102)
- [ ] [D27.3](roadmap/december-index.txt#L220) Request extra funding · [August D39 L5373-5375](MASTER-BUILD-SPEC-2026-08.md#L5373-L5375) · [August D39 L5382-5383](MASTER-BUILD-SPEC-2026-08.md#L5382-L5383) · [August D158 L7227-7233](MASTER-BUILD-SPEC-2026-08.md#L7227-L7233) · [Local tests](../src/test/clubManagerFunding.test.tsx) — One board request per club each season. Confidence, table and spending room affect approval. Checked a blocked signing, refusal and rollover. Preview, cancel, commit and reload passed at 360 and 1366 pixels.
- [ ] [D27.4](roadmap/december-index.txt#L221) Review job security · [August 31 L1212-1217](MASTER-BUILD-SPEC-2026-08.md#L1212-L1217) · [August 31 L1219-1227](MASTER-BUILD-SPEC-2026-08.md#L1219-L1227) · [August 79 L2396-2400](MASTER-BUILD-SPEC-2026-08.md#L2396-L2400) · [August 143 L3611-3616](MASTER-BUILD-SPEC-2026-08.md#L3611-L3616) · [August D30 L5195-5200](MASTER-BUILD-SPEC-2026-08.md#L5195-L5200) · [August D32 L5243-5248](MASTER-BUILD-SPEC-2026-08.md#L5243-L5248) · [August D39 L5384-5387](MASTER-BUILD-SPEC-2026-08.md#L5384-L5387) · [August D40 L5393-5399](MASTER-BUILD-SPEC-2026-08.md#L5393-L5399) · [August D40 L5401-5405](MASTER-BUILD-SPEC-2026-08.md#L5401-L5405) · [August D41 L5417-5421](MASTER-BUILD-SPEC-2026-08.md#L5417-L5421)
- [ ] [D27.5](roadmap/december-index.txt#L222) Interview elsewhere · [August D83 L6075-6077](MASTER-BUILD-SPEC-2026-08.md#L6075-L6077)
- [ ] [D27.6](roadmap/december-index.txt#L223) Continue after dismissal · [August D39 L5384-5387](MASTER-BUILD-SPEC-2026-08.md#L5384-L5387)

## Finances, sponsors and ownership

December [§12](roadmap/december-index.txt#L12) · [§15](roadmap/december-index.txt#L15)

August [32 · Finance system](MASTER-BUILD-SPEC-2026-08.md#L1231) · [33 · Ticketing / concessions / sponsors](MASTER-BUILD-SPEC-2026-08.md#L1269) · [34 · Facilities](MASTER-BUILD-SPEC-2026-08.md#L1291) · [36 · Financial advisor](MASTER-BUILD-SPEC-2026-08.md#L1362) · [149 · New game idea: Owner Mode](MASTER-BUILD-SPEC-2026-08.md#L3670) · [D38 · Fan model](MASTER-BUILD-SPEC-2026-08.md#L5350)

### D28 · Owner

- [ ] [D28.1](roadmap/december-index.txt#L225) Set ticket tiers · [August 33 L1271-1274](MASTER-BUILD-SPEC-2026-08.md#L1271-L1274) · [August D38 L5352-5357](MASTER-BUILD-SPEC-2026-08.md#L5352-L5357) · [August D158 L7227-7233](MASTER-BUILD-SPEC-2026-08.md#L7227-L7233)
- [ ] [D28.2](roadmap/december-index.txt#L226) Expand venue capacity · [August 34 L1293-1298](MASTER-BUILD-SPEC-2026-08.md#L1293-L1298) · [August 34 L1305-1310](MASTER-BUILD-SPEC-2026-08.md#L1305-L1310) · [August 149 L3672-3676](MASTER-BUILD-SPEC-2026-08.md#L3672-L3676) · [Partial](../src/test/clubManagerSeniorProjects.test.tsx) — At Foundry Vale a preseason agreement leases 8,000 extra seats for four seasons. Attendance follows the previous result. The account lists gates and the board share. Verify permanent construction, access pricing and the separate parent stadium.
- [ ] [D28.3](roadmap/december-index.txt#L227) Fund academy facilities · [August 3 L127-133](MASTER-BUILD-SPEC-2026-08.md#L127-L133) · [August 34 L1293-1298](MASTER-BUILD-SPEC-2026-08.md#L1293-L1298) · [August 34 L1305-1310](MASTER-BUILD-SPEC-2026-08.md#L1305-L1310) · [August 149 L3672-3676](MASTER-BUILD-SPEC-2026-08.md#L3672-L3676) · [August B L4339-4347](MASTER-BUILD-SPEC-2026-08.md#L4339-L4347)
- [ ] [D28.4](roadmap/december-index.txt#L228) Select sponsor terms · [August 33 L1277-1285](MASTER-BUILD-SPEC-2026-08.md#L1277-L1285) · [August 33 L1287](MASTER-BUILD-SPEC-2026-08.md#L1287) · [August 149 L3677-3678](MASTER-BUILD-SPEC-2026-08.md#L3677-L3678) · [August D31 L5230-5233](MASTER-BUILD-SPEC-2026-08.md#L5230-L5233)
- [ ] [D28.5](roadmap/december-index.txt#L229) Review operating cash · [August 3 L127-133](MASTER-BUILD-SPEC-2026-08.md#L127-L133) · [August 4 L184-188](MASTER-BUILD-SPEC-2026-08.md#L184-L188) · [August 32 L1233-1239](MASTER-BUILD-SPEC-2026-08.md#L1233-L1239) · [August 32 L1240-1243](MASTER-BUILD-SPEC-2026-08.md#L1240-L1243) · [August 32 L1245-1252](MASTER-BUILD-SPEC-2026-08.md#L1245-L1252) · [August 32 L1253-1256](MASTER-BUILD-SPEC-2026-08.md#L1253-L1256) · [August 32 L1258-1265](MASTER-BUILD-SPEC-2026-08.md#L1258-L1265) · [August 34 L1305-1310](MASTER-BUILD-SPEC-2026-08.md#L1305-L1310) · [August 36 L1364-1368](MASTER-BUILD-SPEC-2026-08.md#L1364-L1368) · [August 59 L1949-1951](MASTER-BUILD-SPEC-2026-08.md#L1949-L1951) · [August 149 L3672-3676](MASTER-BUILD-SPEC-2026-08.md#L3672-L3676) · [August B L4331-4338](MASTER-BUILD-SPEC-2026-08.md#L4331-L4338) · [August D30 L5201-5206](MASTER-BUILD-SPEC-2026-08.md#L5201-L5206) · [August D32 L5249-5253](MASTER-BUILD-SPEC-2026-08.md#L5249-L5253) · [August P L7639-7643](MASTER-BUILD-SPEC-2026-08.md#L7639-L7643) · [Partial](../src/test/clubManagerTransferBank.test.tsx) — Club Manager retains sale proceeds and adjusts the summer grant. Its opening statement separates loan option income and transfer add-ons even when later news hides both. Reload preserved the balance and precise amounts. Other revenue lines and daily, weekly and monthly forecasts need separate checks. A second club can cofund a lease or coaching agreement. The projection and final ledger record the parent payment separately from the purchase. Foundry Vale keeps its own season accounts. A completed preseason tournament can pay a sponsor prize. The projection, ledger and opening receipt agreed to the last £10,000 on current and legacy rules.
- [ ] [D28.6](roadmap/december-index.txt#L230) Appoint a general manager · [August 59 L1945-1946](MASTER-BUILD-SPEC-2026-08.md#L1945-L1946) · [August 149 L3672-3676](MASTER-BUILD-SPEC-2026-08.md#L3672-L3676)

## Staff, coaching and youth development

December [§8](roadmap/december-index.txt#L8) · [§12](roadmap/december-index.txt#L12)

August [29 · Club Manager staff](MASTER-BUILD-SPEC-2026-08.md#L1137) · [37 · Scouting](MASTER-BUILD-SPEC-2026-08.md#L1381) · [38 · Academy](MASTER-BUILD-SPEC-2026-08.md#L1398) · [D80 · Club Manager academy loop](MASTER-BUILD-SPEC-2026-08.md#L6031) · [D81 · Youth generation](MASTER-BUILD-SPEC-2026-08.md#L6047) · [D82 · Staff market](MASTER-BUILD-SPEC-2026-08.md#L6063)

### D25 · Coaching

- [ ] [D25.1](roadmap/december-index.txt#L204) Scout opponent tendencies
- [ ] [D25.2](roadmap/december-index.txt#L205) Allocate practice reps · [August 57 L1896-1897](MASTER-BUILD-SPEC-2026-08.md#L1896-L1897)
- [ ] [D25.3](roadmap/december-index.txt#L206) Install situational plays
- [ ] [D25.4](roadmap/december-index.txt#L207) Assign assistants · [August 29 L1139-1145](MASTER-BUILD-SPEC-2026-08.md#L1139-L1145) · [August 59 L1945-1946](MASTER-BUILD-SPEC-2026-08.md#L1945-L1946) · [August 61 L1987-1988](MASTER-BUILD-SPEC-2026-08.md#L1987-L1988)
- [ ] [D25.5](roadmap/december-index.txt#L208) Unlock coaching specialties · [August 27 L1087-1092](MASTER-BUILD-SPEC-2026-08.md#L1087-L1092) · [August 27 L1093-1098](MASTER-BUILD-SPEC-2026-08.md#L1093-L1098) · [August 27 L1099-1105](MASTER-BUILD-SPEC-2026-08.md#L1099-L1105) · [August 28 L1111-1116](MASTER-BUILD-SPEC-2026-08.md#L1111-L1116) · [August 28 L1117-1122](MASTER-BUILD-SPEC-2026-08.md#L1117-L1122) · [August 28 L1124-1131](MASTER-BUILD-SPEC-2026-08.md#L1124-L1131) · [August 28 L1133](MASTER-BUILD-SPEC-2026-08.md#L1133)
- [ ] [D25.6](roadmap/december-index.txt#L209) Review matchup results

### D26 · Staff

- [ ] [D26.1](roadmap/december-index.txt#L211) Interview candidates · [August 29 L1146-1152](MASTER-BUILD-SPEC-2026-08.md#L1146-L1152) · [August 29 L1154-1159](MASTER-BUILD-SPEC-2026-08.md#L1154-L1159) · [August 29 L1160-1163](MASTER-BUILD-SPEC-2026-08.md#L1160-L1163) · [August 78 L2358-2362](MASTER-BUILD-SPEC-2026-08.md#L2358-L2362) · [August D31 L5223-5229](MASTER-BUILD-SPEC-2026-08.md#L5223-L5229) · [August D82 L6065-6067](MASTER-BUILD-SPEC-2026-08.md#L6065-L6067)
- [ ] [D26.2](roadmap/december-index.txt#L212) Compare tactical fit · [August 29 L1139-1145](MASTER-BUILD-SPEC-2026-08.md#L1139-L1145) · [August 29 L1146-1152](MASTER-BUILD-SPEC-2026-08.md#L1146-L1152) · [August 61 L1987-1988](MASTER-BUILD-SPEC-2026-08.md#L1987-L1988) · [August 78 L2358-2362](MASTER-BUILD-SPEC-2026-08.md#L2358-L2362) · [August D83 L6075-6077](MASTER-BUILD-SPEC-2026-08.md#L6075-L6077) · [August D83 L6082](MASTER-BUILD-SPEC-2026-08.md#L6082)
- [ ] [D26.3](roadmap/december-index.txt#L213) Negotiate staff budget · [August 29 L1154-1159](MASTER-BUILD-SPEC-2026-08.md#L1154-L1159) · [August 59 L1947-1948](MASTER-BUILD-SPEC-2026-08.md#L1947-L1948) · [August D82 L6068-6069](MASTER-BUILD-SPEC-2026-08.md#L6068-L6069)
- [ ] [D26.4](roadmap/december-index.txt#L214) Promote internally · [August 29 L1170-1171](MASTER-BUILD-SPEC-2026-08.md#L1170-L1171)
- [ ] [D26.5](roadmap/december-index.txt#L215) Replace poached assistants · [August 29 L1165-1169](MASTER-BUILD-SPEC-2026-08.md#L1165-L1169) · [August 29 L1170-1171](MASTER-BUILD-SPEC-2026-08.md#L1170-L1171) · [August 59 L1947-1948](MASTER-BUILD-SPEC-2026-08.md#L1947-L1948) · [August D82 L6065-6067](MASTER-BUILD-SPEC-2026-08.md#L6065-L6067)
- [ ] [D26.6](roadmap/december-index.txt#L216) Track staff development · [August 29 L1154-1159](MASTER-BUILD-SPEC-2026-08.md#L1154-L1159) · [August 29 L1160-1163](MASTER-BUILD-SPEC-2026-08.md#L1160-L1163) · [August 57 L1896-1897](MASTER-BUILD-SPEC-2026-08.md#L1896-L1897) · [August D82 L6068-6069](MASTER-BUILD-SPEC-2026-08.md#L6068-L6069)

### X029 · Academy

Check — Youth moving to senior squad retain identity and growth history.

- [ ] [X029.1](roadmap/december-index.txt#L904) Choose scout country · [August 8 L411-413](MASTER-BUILD-SPEC-2026-08.md#L411-L413) · [August 37 L1383-1387](MASTER-BUILD-SPEC-2026-08.md#L1383-L1387) · [August 38 L1400-1408](MASTER-BUILD-SPEC-2026-08.md#L1400-L1408)
- [ ] [X029.2](roadmap/december-index.txt#L905) Target a role · [August 37 L1383-1387](MASTER-BUILD-SPEC-2026-08.md#L1383-L1387) · [August 38 L1400-1408](MASTER-BUILD-SPEC-2026-08.md#L1400-L1408)
- [ ] [X029.3](roadmap/december-index.txt#L906) Set assignment length
- [ ] [X029.4](roadmap/december-index.txt#L907) Read monthly intake · [August 3 L127-133](MASTER-BUILD-SPEC-2026-08.md#L127-L133) · [August B L4339-4347](MASTER-BUILD-SPEC-2026-08.md#L4339-L4347) · [August D80 L6033-6037](MASTER-BUILD-SPEC-2026-08.md#L6033-L6037) · [August D81 L6049-6057](MASTER-BUILD-SPEC-2026-08.md#L6049-L6057)
- [ ] [X029.5](roadmap/december-index.txt#L908) Invite trial · [August D80 L6033-6037](MASTER-BUILD-SPEC-2026-08.md#L6033-L6037)
- [ ] [X029.6](roadmap/december-index.txt#L909) Monitor youth minutes · [August 28 L1111-1116](MASTER-BUILD-SPEC-2026-08.md#L1111-L1116) · [August 30 L1183-1185](MASTER-BUILD-SPEC-2026-08.md#L1183-L1185) · [August D80 L6038-6041](MASTER-BUILD-SPEC-2026-08.md#L6038-L6041)
- [ ] [X029.7](roadmap/december-index.txt#L910) Delay promotion · [August D80 L6038-6041](MASTER-BUILD-SPEC-2026-08.md#L6038-L6041)
- [ ] [X029.8](roadmap/december-index.txt#L911) Review release risk

## Squad selection and tactics

December [§13](roadmap/december-index.txt#L13) · [§19](roadmap/december-index.txt#L19)

August [39 · Squad page](MASTER-BUILD-SPEC-2026-08.md#L1419) · [40 · Tactics](MASTER-BUILD-SPEC-2026-08.md#L1447) · [41 · Substitutions](MASTER-BUILD-SPEC-2026-08.md#L1474) · [42 · Position change / training](MASTER-BUILD-SPEC-2026-08.md#L1497) · [D72 · Player position compatibility](MASTER-BUILD-SPEC-2026-08.md#L5914) · [D73 · Player eligibility](MASTER-BUILD-SPEC-2026-08.md#L5927) · [G · Universal position compatibility matrix](MASTER-BUILD-SPEC-2026-08.md#L7378)

### D23 · Squad

- [ ] [D23.1](roadmap/december-index.txt#L190) Drag any athlete into a tactical slot / [X025.2](roadmap/december-index.txt#L865) Move a player freely · [August 3 L146-149](MASTER-BUILD-SPEC-2026-08.md#L146-L149) · [August 40 L1449-1451](MASTER-BUILD-SPEC-2026-08.md#L1449-L1451) · [August 40 L1465-1470](MASTER-BUILD-SPEC-2026-08.md#L1465-L1470) · [August G L7380-7388](MASTER-BUILD-SPEC-2026-08.md#L7380-L7388) · [August G L7390-7397](MASTER-BUILD-SPEC-2026-08.md#L7390-L7397) · [Partial](../src/test/clubLineupUndo.test.tsx) — Club Manager starters can swap by dragging or using the position picker. The XI preview matched the saved change. A delayed click after a swap or a cancellation cannot open the picker. A fresh pointer press or Enter can. Bench dragging, other sports and accessibility still need work.
- [ ] [D23.2](roadmap/december-index.txt#L191) Use tap-to-swap · [August 41 L1481-1485](MASTER-BUILD-SPEC-2026-08.md#L1481-L1485) · [Partial](../src/test/clubLineupUndo.test.tsx) — Club Manager starters can swap by dragging or using the position picker. The XI preview matched the saved change. A delayed click after a swap or a cancellation cannot open the picker. A fresh pointer press or Enter can. Bench dragging, other sports and accessibility still need work.
- [ ] [D23.3](roadmap/december-index.txt#L192) Preview out-of-position cost · [August 3 L134-140](MASTER-BUILD-SPEC-2026-08.md#L134-L140) · [August 76 L2322-2328](MASTER-BUILD-SPEC-2026-08.md#L2322-L2328) · [August B L4339-4347](MASTER-BUILD-SPEC-2026-08.md#L4339-L4347) · [August D23 L4999-5001](MASTER-BUILD-SPEC-2026-08.md#L4999-L5001) · [Partial](../src/test/clubLineupUndo.test.tsx) — Club Manager starters can swap by dragging or using the position picker. The XI preview matched the saved change. A delayed click after a swap or a cancellation cannot open the picker. A fresh pointer press or Enter can. Bench dragging, other sports and accessibility still need work.
- [ ] [D23.4](roadmap/december-index.txt#L193) Save alternate lineups
- [ ] [D23.5](roadmap/december-index.txt#L194) Auto-fill unlocked slots
- [ ] [D23.6](roadmap/december-index.txt#L195) Assign captain hierarchy · [August 56 L1869](MASTER-BUILD-SPEC-2026-08.md#L1869)

### D24 · Tactics

- [ ] [D24.1](roadmap/december-index.txt#L197) Choose buildup shape · [August 40 L1461-1463](MASTER-BUILD-SPEC-2026-08.md#L1461-L1463)
- [ ] [D24.2](roadmap/december-index.txt#L198) Adjust defensive line · [August 40 L1459-1460](MASTER-BUILD-SPEC-2026-08.md#L1459-L1460)
- [ ] [D24.3](roadmap/december-index.txt#L199) Set pressing triggers · [August 40 L1454-1456](MASTER-BUILD-SPEC-2026-08.md#L1454-L1456)
- [ ] [D24.4](roadmap/december-index.txt#L200) Assign marking · [August 40 L1459-1460](MASTER-BUILD-SPEC-2026-08.md#L1459-L1460)
- [ ] [D24.5](roadmap/december-index.txt#L201) Edit set-piece roles
- [ ] [D24.6](roadmap/december-index.txt#L202) Save plans for leads and deficits

### D48 · Touchline

- [ ] [D48.1](roadmap/december-index.txt#L365) Invert a fullback
- [ ] [D48.2](roadmap/december-index.txt#L366) Choose a target for crosses
- [ ] [D48.3](roadmap/december-index.txt#L367) Assign penalty order
- [ ] [D48.4](roadmap/december-index.txt#L368) Change pressing after a red card
- [ ] [D48.5](roadmap/december-index.txt#L369) Review shot map
- [ ] [D48.6](roadmap/december-index.txt#L370) Compare goals and assists by competition · [Partial](../src/test/cmLeagueLeadersCard.test.tsx) — Club Manager searches the full scorer table without changing rank. Cup-only scorers remain unranked. My squad separates competition goals and explains incomplete tracking. A four-club check reconciled scorer credit in 214 matches including substitute goals, own goals and a shootout. Historical records without a league line remain incomplete.

### X025 · Team sheets

Check — Out-of-role placement is allowed with clear effects while match eligibility still applies.

- [ ] [X025.1](roadmap/december-index.txt#L864) Name a formation · [August 40 L1449-1451](MASTER-BUILD-SPEC-2026-08.md#L1449-L1451)
- [ ] [X025.3](roadmap/december-index.txt#L866) Set in-possession shape · [August 40 L1465-1470](MASTER-BUILD-SPEC-2026-08.md#L1465-L1470)
- [ ] [X025.4](roadmap/december-index.txt#L867) Set defensive shape · [August 40 L1465-1470](MASTER-BUILD-SPEC-2026-08.md#L1465-L1470)
- [ ] [X025.5](roadmap/december-index.txt#L868) Mirror flanks
- [ ] [X025.6](roadmap/december-index.txt#L869) Swap wingers
- [ ] [X025.7](roadmap/december-index.txt#L870) Assign emergency keeper
- [ ] [X025.8](roadmap/december-index.txt#L871) Restore last legal XI

Shared decisions · X025.2 → D23.1

### X026 · Instructions

Check — Two opposing instructions identify the conflict before kickoff.

- [ ] [X026.1](roadmap/december-index.txt#L874) Overlap outside · [August 40 L1461-1463](MASTER-BUILD-SPEC-2026-08.md#L1461-L1463)
- [ ] [X026.2](roadmap/december-index.txt#L875) Underlap inside
- [ ] [X026.3](roadmap/december-index.txt#L876) Check short
- [ ] [X026.4](roadmap/december-index.txt#L877) Attack far post · [August 40 L1461-1463](MASTER-BUILD-SPEC-2026-08.md#L1461-L1463)
- [ ] [X026.5](roadmap/december-index.txt#L878) Hold width · [August 40 L1454-1456](MASTER-BUILD-SPEC-2026-08.md#L1454-L1456)
- [ ] [X026.6](roadmap/december-index.txt#L879) Track runner · [August 40 L1452-1453](MASTER-BUILD-SPEC-2026-08.md#L1452-L1453)
- [ ] [X026.7](roadmap/december-index.txt#L880) Mark tightly · [August 40 L1459-1460](MASTER-BUILD-SPEC-2026-08.md#L1459-L1460)
- [ ] [X026.8](roadmap/december-index.txt#L881) Stay forward on counters

### X027 · Dead balls

Check — An absent taker falls through to the next eligible athlete.

- [ ] [X027.1](roadmap/december-index.txt#L884) Assign left corners
- [ ] [X027.2](roadmap/december-index.txt#L885) Assign right corners
- [ ] [X027.3](roadmap/december-index.txt#L886) Select long free kicks
- [ ] [X027.4](roadmap/december-index.txt#L887) Set near-post runner
- [ ] [X027.5](roadmap/december-index.txt#L888) Keep defenders back
- [ ] [X027.6](roadmap/december-index.txt#L889) Choose short routine
- [ ] [X027.7](roadmap/december-index.txt#L890) Rank backup takers
- [ ] [X027.8](roadmap/december-index.txt#L891) Practice shootout order

### X028 · Touchline

Check — A queued multi-player switch consumes the correct windows.

- [ ] [X028.1](roadmap/december-index.txt#L894) Warm a substitute
- [ ] [X028.2](roadmap/december-index.txt#L895) Queue double switch
- [ ] [X028.3](roadmap/december-index.txt#L896) Cancel pending change
- [ ] [X028.4](roadmap/december-index.txt#L897) Check remaining windows
- [ ] [X028.5](roadmap/december-index.txt#L898) Switch captain
- [ ] [X028.6](roadmap/december-index.txt#L899) Order time management
- [ ] [X028.7](roadmap/december-index.txt#L900) React to extra time
- [ ] [X028.8](roadmap/december-index.txt#L901) Replace dismissed goalkeeper legally

## Scouting, transfers and loans

December [§14](roadmap/december-index.txt#L14) · [§19](roadmap/december-index.txt#L19)

August [35 · Transfer engine](MASTER-BUILD-SPEC-2026-08.md#L1316) · [37 · Scouting](MASTER-BUILD-SPEC-2026-08.md#L1381) · [140 · New game idea: Deadline Day](MASTER-BUILD-SPEC-2026-08.md#L3574) · [145 · New game idea: Scout Combine](MASTER-BUILD-SPEC-2026-08.md#L3632) · [D33 · Club Manager negotiation timer](MASTER-BUILD-SPEC-2026-08.md#L5257) · [D34 · Club Manager transfer AI](MASTER-BUILD-SPEC-2026-08.md#L5270) · [D35 · Club Manager player value model](MASTER-BUILD-SPEC-2026-08.md#L5286) · [H · Player search/selection rule](MASTER-BUILD-SPEC-2026-08.md#L7415)

### D29 · Discovery

- [ ] [D29.1](roadmap/december-index.txt#L232) Assign regions · [August 8 L411-413](MASTER-BUILD-SPEC-2026-08.md#L411-L413) · [August 37 L1383-1387](MASTER-BUILD-SPEC-2026-08.md#L1383-L1387) · [August 38 L1400-1408](MASTER-BUILD-SPEC-2026-08.md#L1400-L1408) · [August D80 L6033-6037](MASTER-BUILD-SPEC-2026-08.md#L6033-L6037)
- [ ] [D29.2](roadmap/december-index.txt#L233) Filter role requirements · [August 37 L1383-1387](MASTER-BUILD-SPEC-2026-08.md#L1383-L1387) · [August 38 L1400-1408](MASTER-BUILD-SPEC-2026-08.md#L1400-L1408)
- [ ] [D29.3](roadmap/december-index.txt#L234) Set scouting hours
- [ ] [D29.4](roadmap/december-index.txt#L235) Follow a prospect · [August 38 L1410-1415](MASTER-BUILD-SPEC-2026-08.md#L1410-L1415) · [August 58 L1924-1927](MASTER-BUILD-SPEC-2026-08.md#L1924-L1927) · [August 59 L1943-1944](MASTER-BUILD-SPEC-2026-08.md#L1943-L1944) · [August 60 L1965-1966](MASTER-BUILD-SPEC-2026-08.md#L1965-L1966) · [August 142 L3603-3605](MASTER-BUILD-SPEC-2026-08.md#L3603-L3605) · [August D80 L6038-6041](MASTER-BUILD-SPEC-2026-08.md#L6038-L6041)
- [ ] [D29.5](roadmap/december-index.txt#L236) Watch recent performances · [August D35 L5295-5299](MASTER-BUILD-SPEC-2026-08.md#L5295-L5299)
- [ ] [D29.6](roadmap/december-index.txt#L237) Track report age · [August 59 L1943-1944](MASTER-BUILD-SPEC-2026-08.md#L1943-L1944) · [August D31 L5223-5229](MASTER-BUILD-SPEC-2026-08.md#L5223-L5229)

### D34 · Transfer desk

- [ ] [D34.1](roadmap/december-index.txt#L267) Enquire about price · [August 35 L1318-1324](MASTER-BUILD-SPEC-2026-08.md#L1318-L1324) · [August 35 L1329-1334](MASTER-BUILD-SPEC-2026-08.md#L1329-L1334) · [August 35 L1354-1358](MASTER-BUILD-SPEC-2026-08.md#L1354-L1358) · [August 36 L1364-1368](MASTER-BUILD-SPEC-2026-08.md#L1364-L1368) · [August 36 L1370-1375](MASTER-BUILD-SPEC-2026-08.md#L1370-L1375) · [August 36 L1377](MASTER-BUILD-SPEC-2026-08.md#L1377) · [August 140 L3576-3581](MASTER-BUILD-SPEC-2026-08.md#L3576-L3581) · [August D34 L5272-5277](MASTER-BUILD-SPEC-2026-08.md#L5272-L5277) · [August D35 L5288-5293](MASTER-BUILD-SPEC-2026-08.md#L5288-L5293) · [August D35 L5295-5299](MASTER-BUILD-SPEC-2026-08.md#L5295-L5299) · [August D35 L5301](MASTER-BUILD-SPEC-2026-08.md#L5301) · [August P L7639-7643](MASTER-BUILD-SPEC-2026-08.md#L7639-L7643) · [Partial](../src/test/clubManagerTransferInstalments.test.ts) — The seller quotes a price before personal terms. Cash and a guaranteed payment count at their stated values. Verify the complete history of bids, counteroffers and club relationships separately.
- [ ] [D34.2](roadmap/december-index.txt#L268) Offer cash plus a player · [August 35 L1329-1334](MASTER-BUILD-SPEC-2026-08.md#L1329-L1334) · [Local tests](../src/test/clubManagerDealMoment.test.tsx) — The Buy screen combined a fee and an eligible reserve. The seller accepted, personal terms completed, the reserve left the squad and his departure was recorded. The full eligible list matched the squad.
- [ ] [D34.3](roadmap/december-index.txt#L269) Schedule installments · [August 32 L1253-1256](MASTER-BUILD-SPEC-2026-08.md#L1253-L1256) · [August 35 L1329-1334](MASTER-BUILD-SPEC-2026-08.md#L1329-L1334) · [Partial](../src/test/clubManagerTransferInstalments.test.ts) — One guaranteed payment can be deferred to next summer. It is booked on signing, persists after resale and settles once. Tests cover reserves, arrears, switching jobs and reload. Choosing multiple dates remains open.
- [ ] [D34.4](roadmap/december-index.txt#L270) Set sell-on share · [August 35 L1329-1334](MASTER-BUILD-SPEC-2026-08.md#L1329-L1334) · [Partial](../scripts/simDealDepth.mjs) — The contract retained a 20% sell-on. Reselling for 30 million increased the selling club’s balance by 24 million. Check the previous club’s own ledger and other disposal routes separately.
- [ ] [D34.5](roadmap/december-index.txt#L271) Add performance bonuses · [August 35 L1325-1327](MASTER-BUILD-SPEC-2026-08.md#L1325-L1327) · [August 35 L1329-1334](MASTER-BUILD-SPEC-2026-08.md#L1329-L1334) · [August 35 L1347-1352](MASTER-BUILD-SPEC-2026-08.md#L1347-L1352) · [August D36 L5310-5314](MASTER-BUILD-SPEC-2026-08.md#L5310-L5314) · [Partial](../src/test/clubManagerAppearanceFees.test.ts) — A senior league appearance clause charges once on the fifth or fifteenth appearance. Used substitutes count. Unused substitutes and European matches do not. Tested arrears, loans and identity after transfers. Other bonus types need separate checks.
- [ ] [D34.6](roadmap/december-index.txt#L272) Negotiate personal terms · [August 3 L127-133](MASTER-BUILD-SPEC-2026-08.md#L127-L133) · [August 4 L184-188](MASTER-BUILD-SPEC-2026-08.md#L184-L188) · [August 6 L275-279](MASTER-BUILD-SPEC-2026-08.md#L275-L279) · [August 35 L1325-1327](MASTER-BUILD-SPEC-2026-08.md#L1325-L1327) · [August 35 L1342-1346](MASTER-BUILD-SPEC-2026-08.md#L1342-L1346) · [August 35 L1347-1352](MASTER-BUILD-SPEC-2026-08.md#L1347-L1352) · [August 39 L1426-1429](MASTER-BUILD-SPEC-2026-08.md#L1426-L1429) · [August 39 L1437-1440](MASTER-BUILD-SPEC-2026-08.md#L1437-L1440) · [August 125 L3322-3325](MASTER-BUILD-SPEC-2026-08.md#L3322-L3325) · [August 140 L3576-3581](MASTER-BUILD-SPEC-2026-08.md#L3576-L3581) · [August 166 L3987-3992](MASTER-BUILD-SPEC-2026-08.md#L3987-L3992) · [August B L4331-4338](MASTER-BUILD-SPEC-2026-08.md#L4331-L4338) · [August D8 L4732-4737](MASTER-BUILD-SPEC-2026-08.md#L4732-L4737) · [August D36 L5315](MASTER-BUILD-SPEC-2026-08.md#L5315) · [August D36 L5318](MASTER-BUILD-SPEC-2026-08.md#L5318) · [August D36 L5320-5323](MASTER-BUILD-SPEC-2026-08.md#L5320-L5323) · [August D158 L7220-7226](MASTER-BUILD-SPEC-2026-08.md#L7220-L7226) · [August P L7639-7643](MASTER-BUILD-SPEC-2026-08.md#L7639-L7643) · [Partial](../src/test/clubManagerDealMoment.test.tsx) — Tested player demands, counteroffers, wage and bonus costs, agreed length, release clause and a signed deal. Young players cannot accept adult terms. Verify the rest of the individual bonus and loyalty terms.

### D35 · Loans

- [ ] [D35.1](roadmap/december-index.txt#L274) Split wages · [August 140 L3576-3581](MASTER-BUILD-SPEC-2026-08.md#L3576-L3581)
- [ ] [D35.2](roadmap/december-index.txt#L275) Promise playing time · [August 39 L1426-1429](MASTER-BUILD-SPEC-2026-08.md#L1426-L1429) · [August 39 L1437-1440](MASTER-BUILD-SPEC-2026-08.md#L1437-L1440) · [August D37 L5337-5338](MASTER-BUILD-SPEC-2026-08.md#L5337-L5338) · [Partial](../src/test/clubManagerSeniorProjects.test.tsx) — A four-season development agreement guarantees ten starts of at least 70 minutes to the one assigned prospect per year. The summer point requires 900 minutes and room below both 85 and the player’s potential. Negotiating promises with an outside loan club remains separate.
- [ ] [D35.3](roadmap/december-index.txt#L276) Set recall window · [Partial](../src/test/clubManagerLoanPlanIntegration.test.ts) — Recall checks the regular window, cost, player identity and squad capacity. The current rules constrain recall. Selecting an individual recall window is still open.
- [ ] [D35.4](roadmap/december-index.txt#L277) Offer purchase option · [August 35 L1337-1340](MASTER-BUILD-SPEC-2026-08.md#L1337-L1340) · [Partial](../src/test/clubManagerLoanPlanIntegration.test.ts) — With the same summer draw, a standard loan allowed the buyer to exercise the agreed option. The lower-fee straight loan returned the same player after a save and reload. Verify negotiation of the option price separately.
- [ ] [D35.5](roadmap/december-index.txt#L278) Agree mandatory purchase trigger · [August 35 L1337-1340](MASTER-BUILD-SPEC-2026-08.md#L1337-L1340)
- [ ] [D35.6](roadmap/december-index.txt#L279) Review usage at parent club · [Partial](../src/test/clubManagerLoanPlanMounted.test.tsx) — The parent club can save a weekly review and recall an eligible player. The second club shows each match, opponent, score and minutes. Its season account keeps starts, substitute appearances, total minutes and the last observed rating. Exact minutes elsewhere still need checking.

### X030 · Transfers

Check — Contracted players never reach free agency solely because a new year began.

- [ ] [X030.2](roadmap/december-index.txt#L915) Offer future start
- [ ] [X030.3](roadmap/december-index.txt#L916) Check permit requirement
- [ ] [X030.4](roadmap/december-index.txt#L917) Negotiate buyback · [August 35 L1335-1336](MASTER-BUILD-SPEC-2026-08.md#L1335-L1336) · [Partial](../scripts/simCmTransferBuyback.mjs) — Accepting the fixed buyback pays less now and preserves a right to negotiate a return next season. Tested ownership, expiry, reload, an earlier sell-on and single exercise after 54 matches. Changing the strike from 125% to 150% failed the quote check. Negotiating the price or date remains open.
- [ ] [X030.5](roadmap/december-index.txt#L918) Propose swap from full squad · [August 35 L1329-1334](MASTER-BUILD-SPEC-2026-08.md#L1329-L1334) · [Local tests](../src/test/clubManagerDealMoment.test.tsx) — The swap selector listed every eligible player from the squad. A reserve outside the starting eleven completed the exchange and left the original club. Check the earlier club’s resale and repurchase rules separately.
- [ ] [X030.6](roadmap/december-index.txt#L919) Request loan extension
- [ ] [X030.7](roadmap/december-index.txt#L920) List surplus player
- [ ] [X030.8](roadmap/december-index.txt#L921) Unlist after injury

Shared decisions · X030.1 → D46.5

## Contracts, free agents and registration

December [§14](roadmap/december-index.txt#L14) · [§15](roadmap/december-index.txt#L15)

August [32 · Finance system](MASTER-BUILD-SPEC-2026-08.md#L1231) · [35 · Transfer engine](MASTER-BUILD-SPEC-2026-08.md#L1316) · [144 · New game idea: Contract Chaos](MASTER-BUILD-SPEC-2026-08.md#L3620) · [D36 · Player contract system](MASTER-BUILD-SPEC-2026-08.md#L5305)

### D36 · Free agency

- [ ] [D36.1](roadmap/december-index.txt#L281) Invite a trialist · [August 63 L2024](MASTER-BUILD-SPEC-2026-08.md#L2024)
- [ ] [D36.2](roadmap/december-index.txt#L282) Pitch roster role · [August 59 L1943-1944](MASTER-BUILD-SPEC-2026-08.md#L1943-L1944) · [August 61 L1982](MASTER-BUILD-SPEC-2026-08.md#L1982)
- [ ] [D36.3](roadmap/december-index.txt#L283) Schedule visits
- [ ] [D36.4](roadmap/december-index.txt#L284) Bid against rivals · [August 59 L1943-1944](MASTER-BUILD-SPEC-2026-08.md#L1943-L1944) · [August 60 L1964-1964](MASTER-BUILD-SPEC-2026-08.md#L1964) · [August 61 L1982](MASTER-BUILD-SPEC-2026-08.md#L1982) · [August 62 L2006-2007](MASTER-BUILD-SPEC-2026-08.md#L2006-L2007) · [August 63 L2024](MASTER-BUILD-SPEC-2026-08.md#L2024)
- [ ] [D36.5](roadmap/december-index.txt#L285) Set walk-away price · [August 59 L1943-1944](MASTER-BUILD-SPEC-2026-08.md#L1943-L1944) · [August 61 L1982](MASTER-BUILD-SPEC-2026-08.md#L1982) · [August D33 L5259-5264](MASTER-BUILD-SPEC-2026-08.md#L5259-L5264)
- [ ] [D36.6](roadmap/december-index.txt#L286) Track unsigned veterans · [Partial](../src/test/clubManagerRivalReleases.test.tsx) — Opt into other clubs releasing surplus veterans after a depth review. Keep the former team, release season, wage ask and player identity when unsigned. Other sports, alerts and negotiations with multiple clubs remain open.

### D37 · Contracts

- [ ] [D37.1](roadmap/december-index.txt#L288) Offer option years · [August 60 L1962-1962](MASTER-BUILD-SPEC-2026-08.md#L1962)
- [ ] [D37.2](roadmap/december-index.txt#L289) Set guarantees · [August 59 L1938-1940](MASTER-BUILD-SPEC-2026-08.md#L1938-L1940) · [August 60 L1962-1962](MASTER-BUILD-SPEC-2026-08.md#L1962) · [August 61 L1986](MASTER-BUILD-SPEC-2026-08.md#L1986)
- [ ] [D37.3](roadmap/december-index.txt#L290) Negotiate release clause · [August 35 L1341](MASTER-BUILD-SPEC-2026-08.md#L1341) · [August 35 L1347-1352](MASTER-BUILD-SPEC-2026-08.md#L1347-L1352) · [August D36 L5316-5317](MASTER-BUILD-SPEC-2026-08.md#L5316-L5317) · [Partial](../src/test/clubManagerDealMoment.test.tsx) — The agent countered only the wage shortfall. The signed exit price survived reload and a discounted buyout still required the signing bonus. Verify other leagues and transfer routes separately.
- [ ] [D37.4](roadmap/december-index.txt#L291) Request movement consent
- [ ] [D37.5](roadmap/december-index.txt#L292) Review projected cap · [August 59 L1938-1940](MASTER-BUILD-SPEC-2026-08.md#L1938-L1940) · [August 60 L1959-1961](MASTER-BUILD-SPEC-2026-08.md#L1959-L1961) · [August 141 L3589-3593](MASTER-BUILD-SPEC-2026-08.md#L3589-L3593)
- [ ] [D37.6](roadmap/december-index.txt#L293) Extend before expiry · [August 60 L1962-1962](MASTER-BUILD-SPEC-2026-08.md#L1962) · [August 61 L1986](MASTER-BUILD-SPEC-2026-08.md#L1986) · [August 140 L3576-3581](MASTER-BUILD-SPEC-2026-08.md#L3576-L3581) · [August D31 L5223-5229](MASTER-BUILD-SPEC-2026-08.md#L5223-L5229) · [August D36 L5307-5309](MASTER-BUILD-SPEC-2026-08.md#L5307-L5309) · [August D36 L5320-5323](MASTER-BUILD-SPEC-2026-08.md#L5320-L5323) · [Partial](../src/lib/clubManager.ts) — Earlier extensions and ten-year adult terms are in the club contract flow. Retain the youth limit and verify release behavior.

### D38 · Roster compliance

- [ ] [D38.1](roadmap/december-index.txt#L295) Inspect illegal roster reason · [August 59 L1938-1940](MASTER-BUILD-SPEC-2026-08.md#L1938-L1940) · [August 61 L1983](MASTER-BUILD-SPEC-2026-08.md#L1983)
- [ ] [D38.2](roadmap/december-index.txt#L296) Compare cut consequences · [August 61 L1983](MASTER-BUILD-SPEC-2026-08.md#L1983)
- [ ] [D38.3](roadmap/december-index.txt#L297) Process waivers · [August 61 L1983](MASTER-BUILD-SPEC-2026-08.md#L1983)
- [ ] [D38.4](roadmap/december-index.txt#L298) Assign reserve status · [August 61 L1983](MASTER-BUILD-SPEC-2026-08.md#L1983) · [August 62 L2009](MASTER-BUILD-SPEC-2026-08.md#L2009)
- [ ] [D38.5](roadmap/december-index.txt#L299) Replace injured player · [August 62 L2009](MASTER-BUILD-SPEC-2026-08.md#L2009) · [August D31 L5230-5233](MASTER-BUILD-SPEC-2026-08.md#L5230-L5233)
- [ ] [D38.6](roadmap/december-index.txt#L300) Recheck deadline eligibility · [August 62 L2006-2007](MASTER-BUILD-SPEC-2026-08.md#L2006-L2007) · [August 140 L3583](MASTER-BUILD-SPEC-2026-08.md#L3583)

### X031 · Registration

Check — A league-eligible player can still be correctly unavailable for a cup.

- [ ] [X031.1](roadmap/december-index.txt#L924) Inspect homegrown count
- [ ] [X031.2](roadmap/december-index.txt#L925) Review foreign slots
- [ ] [X031.3](roadmap/december-index.txt#L926) Separate domestic roster
- [ ] [X031.4](roadmap/december-index.txt#L927) Choose continental roster
- [ ] [X031.5](roadmap/december-index.txt#L928) Check cup eligibility
- [ ] [X031.6](roadmap/december-index.txt#L929) Identify exempt youth
- [ ] [X031.7](roadmap/december-index.txt#L930) Preview deadline changes
- [ ] [X031.8](roadmap/december-index.txt#L931) Fill last slot manually

## Competition rules, tables and promotion

December [§10](roadmap/december-index.txt#L10) · [§19](roadmap/december-index.txt#L19)

August [46 · Competitions engine](MASTER-BUILD-SPEC-2026-08.md#L1598) · [47 · Tables and brackets](MASTER-BUILD-SPEC-2026-08.md#L1630) · [117 · Historical era architecture](MASTER-BUILD-SPEC-2026-08.md#L3138) · [D76 · Competition rule test suite](MASTER-BUILD-SPEC-2026-08.md#L5961) · [D77 · Football competition examples](MASTER-BUILD-SPEC-2026-08.md#L5977)

### D43 · League center

- [ ] [D43.1](roadmap/december-index.txt#L330) Sort standings · [August 3 L134-140](MASTER-BUILD-SPEC-2026-08.md#L134-L140) · [August 6 L348-354](MASTER-BUILD-SPEC-2026-08.md#L348-L354) · [August 47 L1632-1638](MASTER-BUILD-SPEC-2026-08.md#L1632-L1638) · [August 47 L1639-1643](MASTER-BUILD-SPEC-2026-08.md#L1639-L1643) · [August 47 L1645-1646](MASTER-BUILD-SPEC-2026-08.md#L1645-L1646) · [August 125 L3326-3330](MASTER-BUILD-SPEC-2026-08.md#L3326-L3330) · [August 166 L3981-3986](MASTER-BUILD-SPEC-2026-08.md#L3981-L3986) · [August B L4339-4347](MASTER-BUILD-SPEC-2026-08.md#L4339-L4347) · [August D30 L5195-5200](MASTER-BUILD-SPEC-2026-08.md#L5195-L5200)
- [ ] [D43.2](roadmap/december-index.txt#L331) Explain tiebreakers · [August 3 L134-140](MASTER-BUILD-SPEC-2026-08.md#L134-L140) · [August 6 L320-324](MASTER-BUILD-SPEC-2026-08.md#L320-L324) · [August 6 L348-354](MASTER-BUILD-SPEC-2026-08.md#L348-L354) · [August D76 L5963-5971](MASTER-BUILD-SPEC-2026-08.md#L5963-L5971) · [Partial](../src/lib/clubManagerSpanishPlayoffs.ts) — The higher finisher hosts each second leg and advances on level aggregate after extra time. Earlier Spanish careers retain direct promotion. Check other competitions, historical tiebreaks and each era’s rules separately.
- [ ] [D43.3](roadmap/december-index.txt#L332) Follow playoff picture · [August 6 L320-324](MASTER-BUILD-SPEC-2026-08.md#L320-L324) · [August 46 L1612-1614](MASTER-BUILD-SPEC-2026-08.md#L1612-L1614) · [August 47 L1648-1654](MASTER-BUILD-SPEC-2026-08.md#L1648-L1654) · [August D77 L5984-5987](MASTER-BUILD-SPEC-2026-08.md#L5984-L5987) · [August D99 L6332-6333](MASTER-BUILD-SPEC-2026-08.md#L6332-L6333) · [Partial](../src/test/clubManagerSpanishPlayoffs.test.ts) — In new Spanish Club Manager starts the top two in Segunda go up directly. Two semifinals and a final settle the third place. The draw, scores and aggregate survive reload. The review and next league use the actual winner. In Soccer Career, promotion gaps follow the Championship table. Play 46 matchdays, send third through eighth to the bracket and verify all three arrivals in the Premier League after reloading. Older careers retain their rules. Other playoff formats remain open.
- [ ] [D43.4](roadmap/december-index.txt#L333) Inspect relegation risk · [August 6 L320-324](MASTER-BUILD-SPEC-2026-08.md#L320-L324) · [August 46 L1612-1614](MASTER-BUILD-SPEC-2026-08.md#L1612-L1614) · [August D77 L5984-5987](MASTER-BUILD-SPEC-2026-08.md#L5984-L5987) · [August D135 L6901-6903](MASTER-BUILD-SPEC-2026-08.md#L6901-L6903)
- [ ] [D43.5](roadmap/december-index.txt#L334) Preview qualification paths · [August 6 L348-354](MASTER-BUILD-SPEC-2026-08.md#L348-L354) · [August 6 L355-356](MASTER-BUILD-SPEC-2026-08.md#L355-L356) · [August 46 L1619-1620](MASTER-BUILD-SPEC-2026-08.md#L1619-L1620) · [August 47 L1639-1643](MASTER-BUILD-SPEC-2026-08.md#L1639-L1643) · [August 47 L1648-1654](MASTER-BUILD-SPEC-2026-08.md#L1648-L1654) · [August 47 L1658-1658](MASTER-BUILD-SPEC-2026-08.md#L1658) · [August 155 L3758-3763](MASTER-BUILD-SPEC-2026-08.md#L3758-L3763) · [August D76 L5963-5971](MASTER-BUILD-SPEC-2026-08.md#L5963-L5971) · [Partial](../scripts/qa/careerCupDefenceAudit.mjs) — Soccer Career checks the prior European final, the played Premier League table and recorded top-flight champions. The current team, transfers and loans use the same rules. Across 600 ten-season paths, 497 holders entered, including 62 otherwise excluded by the draw. Only the played English top flight supplies a full order for European qualification. A separate Club Manager audit followed English champions, FA Cup winners and a runner-up after a double into the Community Shield. Two 2029 Club World Cup draws retained 63 matches each on reload. Other leagues, editions, associations and qualification paths still need coverage.
- [ ] [D43.6](roadmap/december-index.txt#L335) Watch out-of-town scores

### D47 · Club pyramid

- [ ] [D47.1](roadmap/december-index.txt#L358) Run youth intake · [August D21 L4966-4967](MASTER-BUILD-SPEC-2026-08.md#L4966-L4967) · [Partial](../src/test/historicalIntakes.test.tsx) — Club Manager search explains future, current and missed classes. Signing a 2022 Barcelona graduate requires a place and wages. A duplicate signing is blocked. Compare the broader academy, AI promotions, registration and other sports.
- [ ] [D47.2](roadmap/december-index.txt#L359) Promote an academy player · [Partial](../src/test/historicalIntakes.test.tsx) — Club Manager search explains future, current and missed classes. Signing a 2022 Barcelona graduate requires a place and wages. A duplicate signing is blocked. Compare the broader academy, AI promotions, registration and other sports.
- [ ] [D47.3](roadmap/december-index.txt#L360) Register competition squads
- [ ] [D47.4](roadmap/december-index.txt#L361) Manage fixture congestion
- [ ] [D47.5](roadmap/december-index.txt#L362) Qualify through cup routes · [August D135 L6901-6903](MASTER-BUILD-SPEC-2026-08.md#L6901-L6903)
- [ ] [D47.6](roadmap/december-index.txt#L363) Survive promotion on a tight budget · [August D135 L6901-6903](MASTER-BUILD-SPEC-2026-08.md#L6901-L6903)

### X032 · Competition

Check — Shootout kicks do not inflate career goal totals.

- [ ] [X032.1](roadmap/december-index.txt#L934) Inspect aggregate result · [August 46 L1608-1611](MASTER-BUILD-SPEC-2026-08.md#L1608-L1611) · [August 46 L1615-1616](MASTER-BUILD-SPEC-2026-08.md#L1615-L1616) · [August D77 L5984-5987](MASTER-BUILD-SPEC-2026-08.md#L5984-L5987) · [Partial](../src/test/clubManagerSpanishPlayoffs.test.ts) — In new Spanish Club Manager starts the top two in Segunda go up directly. Two semifinals and a final settle the third place. The draw, scores and aggregate survive reload. The review and next league use the actual winner. In Soccer Career, promotion gaps follow the Championship table. Play 46 matchdays, send third through eighth to the bracket and verify all three arrivals in the Premier League after reloading. Older careers retain their rules. Other playoff formats remain open.
- [ ] [X032.2](roadmap/december-index.txt#L935) Check era-specific tiebreak · [August 6 L320-324](MASTER-BUILD-SPEC-2026-08.md#L320-L324) · [August 6 L339-347](MASTER-BUILD-SPEC-2026-08.md#L339-L347) · [August 6 L355-356](MASTER-BUILD-SPEC-2026-08.md#L355-L356) · [August 46 L1600-1602](MASTER-BUILD-SPEC-2026-08.md#L1600-L1602) · [August 46 L1615-1616](MASTER-BUILD-SPEC-2026-08.md#L1615-L1616) · [August 46 L1622-1626](MASTER-BUILD-SPEC-2026-08.md#L1622-L1626) · [August 125 L3326-3330](MASTER-BUILD-SPEC-2026-08.md#L3326-L3330) · [August 166 L3993-3994](MASTER-BUILD-SPEC-2026-08.md#L3993-L3994) · [August D76 L5963-5971](MASTER-BUILD-SPEC-2026-08.md#L5963-L5971) · [August D76 L5973](MASTER-BUILD-SPEC-2026-08.md#L5973) · [August D77 L5979-5983](MASTER-BUILD-SPEC-2026-08.md#L5979-L5983) · [Partial](../src/lib/clubManagerSpanishPlayoffs.ts) — The higher finisher hosts each second leg and advances on level aggregate after extra time. Earlier Spanish careers retain direct promotion. Check other competitions, historical tiebreaks and each era’s rules separately.
- [ ] [X032.3](roadmap/december-index.txt#L936) View group permutations · [August 46 L1604-1607](MASTER-BUILD-SPEC-2026-08.md#L1604-L1607) · [August 46 L1622-1626](MASTER-BUILD-SPEC-2026-08.md#L1622-L1626) · [August D77 L5979-5983](MASTER-BUILD-SPEC-2026-08.md#L5979-L5983)
- [ ] [X032.4](roadmap/december-index.txt#L937) Follow coefficient changes where supported · [August 46 L1617-1618](MASTER-BUILD-SPEC-2026-08.md#L1617-L1618)
- [ ] [X032.5](roadmap/december-index.txt#L938) Review fixture rearrangement
- [ ] [X032.6](roadmap/december-index.txt#L939) See playoff draw · [August 46 L1612-1614](MASTER-BUILD-SPEC-2026-08.md#L1612-L1614) · [August 46 L1617-1618](MASTER-BUILD-SPEC-2026-08.md#L1617-L1618) · [August 47 L1648-1654](MASTER-BUILD-SPEC-2026-08.md#L1648-L1654) · [August 47 L1658-1658](MASTER-BUILD-SPEC-2026-08.md#L1658) · [Partial](../src/test/clubManagerSpanishPlayoffs.test.ts) — In new Spanish Club Manager starts the top two in Segunda go up directly. Two semifinals and a final settle the third place. The draw, scores and aggregate survive reload. The review and next league use the actual winner. In Soccer Career, promotion gaps follow the Championship table. Play 46 matchdays, send third through eighth to the bracket and verify all three arrivals in the Premier League after reloading. Older careers retain their rules. Other playoff formats remain open.
- [ ] [X032.7](roadmap/december-index.txt#L940) Inspect extra-time rules · [August 46 L1608-1611](MASTER-BUILD-SPEC-2026-08.md#L1608-L1611) · [Partial](../src/lib/clubManagerSpanishPlayoffs.ts) — The higher finisher hosts each second leg and advances on level aggregate after extra time. Earlier Spanish careers retain direct promotion. Check other competitions, historical tiebreaks and each era’s rules separately.
- [ ] [X032.8](roadmap/december-index.txt#L941) Review shootout log · [Partial](../src/test/soccerOpeningCupKicks.test.tsx) — In Soccer Career, replay the Community Shield or German Supercup kick by kick, including sudden death. A tied match stays a draw for player goals. The reconstructed tally must agree with the save. Other competitions and games still need review.

## News, inbox, media and promises

December [§16](roadmap/december-index.txt#L16) · [§18](roadmap/december-index.txt#L18)

August [31 · Fan / board / player sentiment](MASTER-BUILD-SPEC-2026-08.md#L1210) · [53 · Media / headlines](MASTER-BUILD-SPEC-2026-08.md#L1792) · [55 · Rivalry system](MASTER-BUILD-SPEC-2026-08.md#L1845) · [100 · News engine](MASTER-BUILD-SPEC-2026-08.md#L2834) · [D31 · Club Manager inbox](MASTER-BUILD-SPEC-2026-08.md#L5221) · [D32 · Club Manager message consequences](MASTER-BUILD-SPEC-2026-08.md#L5241) · [D37 · Player morale system](MASTER-BUILD-SPEC-2026-08.md#L5327) · [D41 · Media system](MASTER-BUILD-SPEC-2026-08.md#L5409) · [D42 · Poll system](MASTER-BUILD-SPEC-2026-08.md#L5430)

### D06 · Inbox

- [ ] [D06.1](roadmap/december-index.txt#L71) Group by storyline · [August D31 L5223-5229](MASTER-BUILD-SPEC-2026-08.md#L5223-L5229)
- [ ] [D06.2](roadmap/december-index.txt#L72) Sort by expiry · [August D31 L5230-5233](MASTER-BUILD-SPEC-2026-08.md#L5230-L5233)
- [ ] [D06.3](roadmap/december-index.txt#L73) Snooze until next decision
- [ ] [D06.4](roadmap/december-index.txt#L74) Compare replies and costs · [August D31 L5234-5237](MASTER-BUILD-SPEC-2026-08.md#L5234-L5237)
- [ ] [D06.5](roadmap/december-index.txt#L75) Delegate categories
- [ ] [D06.6](roadmap/december-index.txt#L76) Read past promises · [August D32 L5249-5253](MASTER-BUILD-SPEC-2026-08.md#L5249-L5253) · [August D37 L5337-5338](MASTER-BUILD-SPEC-2026-08.md#L5337-L5338)

### D45 · News

- [ ] [D45.1](roadmap/december-index.txt#L344) Follow selected teams · [August 101 L2865-2868](MASTER-BUILD-SPEC-2026-08.md#L2865-L2868)
- [ ] [D45.2](roadmap/december-index.txt#L345) Mute rumor categories · [August 53 L1796-1796](MASTER-BUILD-SPEC-2026-08.md#L1796) · [August 53 L1803-1803](MASTER-BUILD-SPEC-2026-08.md#L1803) · [August D41 L5417-5421](MASTER-BUILD-SPEC-2026-08.md#L5417-L5421) · [August D88 L6149-6154](MASTER-BUILD-SPEC-2026-08.md#L6149-L6154)
- [ ] [D45.3](roadmap/december-index.txt#L346) Inspect original event · [August 53 L1794-1795](MASTER-BUILD-SPEC-2026-08.md#L1794-L1795) · [August 53 L1800-1800](MASTER-BUILD-SPEC-2026-08.md#L1800) · [August 53 L1801-1802](MASTER-BUILD-SPEC-2026-08.md#L1801-L1802) · [August 53 L1805-1805](MASTER-BUILD-SPEC-2026-08.md#L1805) · [August 53 L1807-1813](MASTER-BUILD-SPEC-2026-08.md#L1807-L1813) · [August 59 L1947-1948](MASTER-BUILD-SPEC-2026-08.md#L1947-L1948) · [August 100 L2836-2842](MASTER-BUILD-SPEC-2026-08.md#L2836-L2842) · [August 100 L2844-2848](MASTER-BUILD-SPEC-2026-08.md#L2844-L2848) · [August 100 L2849-2853](MASTER-BUILD-SPEC-2026-08.md#L2849-L2853) · [August D31 L5234-5237](MASTER-BUILD-SPEC-2026-08.md#L5234-L5237) · [August D41 L5411-5416](MASTER-BUILD-SPEC-2026-08.md#L5411-L5416) · [August D41 L5426](MASTER-BUILD-SPEC-2026-08.md#L5426)
- [ ] [D45.4](roadmap/december-index.txt#L347) Read correction after deal collapses · [August 53 L1796-1796](MASTER-BUILD-SPEC-2026-08.md#L1796) · [August 100 L2849-2853](MASTER-BUILD-SPEC-2026-08.md#L2849-L2853) · [August D41 L5417-5421](MASTER-BUILD-SPEC-2026-08.md#L5417-L5421)
- [ ] [D45.5](roadmap/december-index.txt#L348) Track a rivalry · [August 13 L657-664](MASTER-BUILD-SPEC-2026-08.md#L657-L664) · [August 53 L1797-1799](MASTER-BUILD-SPEC-2026-08.md#L1797-L1799) · [August 55 L1847-1850](MASTER-BUILD-SPEC-2026-08.md#L1847-L1850)
- [ ] [D45.6](roadmap/december-index.txt#L349) Read local and national reactions · [August 31 L1219-1227](MASTER-BUILD-SPEC-2026-08.md#L1219-L1227) · [August 53 L1794-1795](MASTER-BUILD-SPEC-2026-08.md#L1794-L1795) · [August 53 L1797-1799](MASTER-BUILD-SPEC-2026-08.md#L1797-L1799) · [August 57 L1894-1895](MASTER-BUILD-SPEC-2026-08.md#L1894-L1895) · [August 58 L1928-1930](MASTER-BUILD-SPEC-2026-08.md#L1928-L1930) · [August 59 L1947-1948](MASTER-BUILD-SPEC-2026-08.md#L1947-L1948) · [August 59 L1949-1951](MASTER-BUILD-SPEC-2026-08.md#L1949-L1951) · [August B L4339-4347](MASTER-BUILD-SPEC-2026-08.md#L4339-L4347) · [August D41 L5422-5424](MASTER-BUILD-SPEC-2026-08.md#L5422-L5424) · [August D87 L6136-6139](MASTER-BUILD-SPEC-2026-08.md#L6136-L6139) · [August D88 L6149-6154](MASTER-BUILD-SPEC-2026-08.md#L6149-L6154)

### X007 · Activity feed

Check — A muted story cannot hide an expiring required decision.

- [ ] [X007.1](roadmap/december-index.txt#L684) Mark read
- [ ] [X007.2](roadmap/december-index.txt#L685) Mark unread
- [ ] [X007.3](roadmap/december-index.txt#L686) Mute one thread
- [ ] [X007.4](roadmap/december-index.txt#L687) Watch a single deadline · [August 140 L3583](MASTER-BUILD-SPEC-2026-08.md#L3583)
- [ ] [X007.5](roadmap/december-index.txt#L688) Expand transaction terms
- [ ] [X007.6](roadmap/december-index.txt#L689) Jump to player
- [ ] [X007.7](roadmap/december-index.txt#L690) Hide spoilers
- [ ] [X007.8](roadmap/december-index.txt#L691) Summarize skipped weeks

## Website navigation and discovery

December [§2](roadmap/december-index.txt#L2) · [§26](roadmap/december-index.txt#L26)

August [8 · Country and region display](MASTER-BUILD-SPEC-2026-08.md#L405) · [10 · Global site layout / shared shell](MASTER-BUILD-SPEC-2026-08.md#L500) · [11 · Home page](MASTER-BUILD-SPEC-2026-08.md#L532) · [17 · Global game contract](MASTER-BUILD-SPEC-2026-08.md#L760) · [18 · Game help / question mark system](MASTER-BUILD-SPEC-2026-08.md#L800) · [93 · Home / game design system](MASTER-BUILD-SPEC-2026-08.md#L2690) · [116 · Football/soccer terminology](MASTER-BUILD-SPEC-2026-08.md#L3122) · [152 · Game discovery / recommendation engine](MASTER-BUILD-SPEC-2026-08.md#L3695) · [153 · Homepage personalization](MASTER-BUILD-SPEC-2026-08.md#L3715) · [D11 · Game Registry](MASTER-BUILD-SPEC-2026-08.md#L4784) · [D15 · Game UI State Machine](MASTER-BUILD-SPEC-2026-08.md#L4862) · [D45 · Sports hubs](MASTER-BUILD-SPEC-2026-08.md#L5473) · [D59 · Game routing](MASTER-BUILD-SPEC-2026-08.md#L5705) · [D63 · Design system](MASTER-BUILD-SPEC-2026-08.md#L5781) · [D64 · Sports visual language](MASTER-BUILD-SPEC-2026-08.md#L5802) · [D65 · Iconography](MASTER-BUILD-SPEC-2026-08.md#L5820) · [D71 · Flag component](MASTER-BUILD-SPEC-2026-08.md#L5900) · [D124 · Platform search](MASTER-BUILD-SPEC-2026-08.md#L6715) · [D125 · Sport search](MASTER-BUILD-SPEC-2026-08.md#L6728)

### D02 · Find a game

- [ ] [D02.1](roadmap/december-index.txt#L43) Search by nickname or sport · [August 11 L559-560](MASTER-BUILD-SPEC-2026-08.md#L559-L560) · [August D124 L6717-6724](MASTER-BUILD-SPEC-2026-08.md#L6717-L6724) · [August D125 L6730-6732](MASTER-BUILD-SPEC-2026-08.md#L6730-L6732) · [August O L7591-7599](MASTER-BUILD-SPEC-2026-08.md#L7591-L7599)
- [ ] [D02.2](roadmap/december-index.txt#L44) Filter by available time · [August 1 L43-50](MASTER-BUILD-SPEC-2026-08.md#L43-L50)
- [ ] [D02.3](roadmap/december-index.txt#L45) Filter solo or local group
- [ ] [D02.4](roadmap/december-index.txt#L46) Pin favorites · [August B L4320-4325](MASTER-BUILD-SPEC-2026-08.md#L4320-L4325)
- [ ] [D02.5](roadmap/december-index.txt#L47) Hide completed daily challenges · [August 138 L3542-3544](MASTER-BUILD-SPEC-2026-08.md#L3542-L3544)
- [ ] [D02.6](roadmap/december-index.txt#L48) Randomize among unplayed games · [August 152 L3704-3711](MASTER-BUILD-SPEC-2026-08.md#L3704-L3711)

### D05 · Quick actions

- [ ] [D05.1](roadmap/december-index.txt#L64) Pin next match · [August D30 L5195-5200](MASTER-BUILD-SPEC-2026-08.md#L5195-L5200)
- [ ] [D05.2](roadmap/december-index.txt#L65) Jump to deadline
- [ ] [D05.3](roadmap/december-index.txt#L66) Switch competition
- [ ] [D05.4](roadmap/december-index.txt#L67) Open recent players
- [ ] [D05.5](roadmap/december-index.txt#L68) Return to prior filter and scroll · [August 11 L559-560](MASTER-BUILD-SPEC-2026-08.md#L559-L560)
- [ ] [D05.6](roadmap/december-index.txt#L69) Search historical records · [August 155 L3751-3757](MASTER-BUILD-SPEC-2026-08.md#L3751-L3757) · [August D125 L6734-6735](MASTER-BUILD-SPEC-2026-08.md#L6734-L6735)

### X001 · First visit

Check — Skipping preserves defaults and leaves help accessible.

- [ ] [X001.1](roadmap/december-index.txt#L624) Skip intro
- [ ] [X001.2](roadmap/december-index.txt#L625) Try a guest save · [August D134 L6868-6875](MASTER-BUILD-SPEC-2026-08.md#L6868-L6875)
- [ ] [X001.3](roadmap/december-index.txt#L626) Choose theme
- [ ] [X001.4](roadmap/december-index.txt#L627) Set favorite sports · [August 13 L611-619](MASTER-BUILD-SPEC-2026-08.md#L611-L619) · [August 152 L3697-3702](MASTER-BUILD-SPEC-2026-08.md#L3697-L3702) · [August 153 L3720-3726](MASTER-BUILD-SPEC-2026-08.md#L3720-L3726) · [August D1 L4465-4476](MASTER-BUILD-SPEC-2026-08.md#L4465-L4476) · [August D3 L4602-4611](MASTER-BUILD-SPEC-2026-08.md#L4602-L4611)
- [ ] [X001.5](roadmap/december-index.txt#L628) Preview difficulty examples · [August 106 L2981-2985](MASTER-BUILD-SPEC-2026-08.md#L2981-L2985) · [August 106 L2986-2990](MASTER-BUILD-SPEC-2026-08.md#L2986-L2990) · [August D151 L7134-7142](MASTER-BUILD-SPEC-2026-08.md#L7134-L7142)
- [ ] [X001.6](roadmap/december-index.txt#L629) Choose guided setup
- [ ] [X001.7](roadmap/december-index.txt#L630) Resume an interrupted tutorial
- [ ] [X001.8](roadmap/december-index.txt#L631) Replay one lesson

### X002 · Discover

Check — A zero-result screen preserves the query and offers one useful reset.

- [ ] [X002.1](roadmap/december-index.txt#L634) Search abbreviations · [August D124 L6717-6724](MASTER-BUILD-SPEC-2026-08.md#L6717-L6724)
- [ ] [X002.2](roadmap/december-index.txt#L635) Exclude unavailable modes · [August D11 L4804-4811](MASTER-BUILD-SPEC-2026-08.md#L4804-L4811)
- [ ] [X002.3](roadmap/december-index.txt#L636) Filter input type
- [ ] [X002.4](roadmap/december-index.txt#L637) Show recently updated games · [August 11 L550-557](MASTER-BUILD-SPEC-2026-08.md#L550-L557) · [August 152 L3704-3711](MASTER-BUILD-SPEC-2026-08.md#L3704-L3711) · [August D11 L4795-4802](MASTER-BUILD-SPEC-2026-08.md#L4795-L4802)
- [ ] [X002.5](roadmap/december-index.txt#L638) Shuffle within a sport
- [ ] [X002.6](roadmap/december-index.txt#L639) Clear one filter
- [ ] [X002.7](roadmap/december-index.txt#L640) Undo a hidden game
- [ ] [X002.8](roadmap/december-index.txt#L641) Pin a row

## Mobile, accessibility and input

December [§26](roadmap/december-index.txt#L26) · [§28](roadmap/december-index.txt#L28)

August [95 · Mobile](MASTER-BUILD-SPEC-2026-08.md#L2732) · [96 · Accessibility](MASTER-BUILD-SPEC-2026-08.md#L2749) · [97 · Animation system](MASTER-BUILD-SPEC-2026-08.md#L2767) · [127 · Error handling](MASTER-BUILD-SPEC-2026-08.md#L3347) · [D16 · Global Loading Experience](MASTER-BUILD-SPEC-2026-08.md#L4879) · [D17 · Global Error Experience](MASTER-BUILD-SPEC-2026-08.md#L4898) · [D51 · Accessibility acceptance](MASTER-BUILD-SPEC-2026-08.md#L5574) · [D67 · Match center mobile](MASTER-BUILD-SPEC-2026-08.md#L5842) · [D68 · Club Manager mobile](MASTER-BUILD-SPEC-2026-08.md#L5856) · [D154 · Mobile first for games](MASTER-BUILD-SPEC-2026-08.md#L7167) · [D155 · Accessibility first](MASTER-BUILD-SPEC-2026-08.md#L7178)

### D83 · Controls

- [ ] [D83.1](roadmap/december-index.txt#L610) Remap shortcuts
- [ ] [D83.2](roadmap/december-index.txt#L611) Toggle sound separately · [August 167 L4012-4014](MASTER-BUILD-SPEC-2026-08.md#L4012-L4014)
- [ ] [D83.3](roadmap/december-index.txt#L612) Reduce motion · [August 96 L2756-2757](MASTER-BUILD-SPEC-2026-08.md#L2756-L2757) · [August 96 L2763](MASTER-BUILD-SPEC-2026-08.md#L2763) · [August 159 L3815-3821](MASTER-BUILD-SPEC-2026-08.md#L3815-L3821) · [August 167 L4012-4014](MASTER-BUILD-SPEC-2026-08.md#L4012-L4014) · [August B L4407-4413](MASTER-BUILD-SPEC-2026-08.md#L4407-L4413) · [August D51 L5576-5580](MASTER-BUILD-SPEC-2026-08.md#L5576-L5580) · [August D63 L5791-5798](MASTER-BUILD-SPEC-2026-08.md#L5791-L5798) · [August D119 L6650-6657](MASTER-BUILD-SPEC-2026-08.md#L6650-L6657) · [August D155 L7180](MASTER-BUILD-SPEC-2026-08.md#L7180) · [August Q L7677-7683](MASTER-BUILD-SPEC-2026-08.md#L7677-L7683)
- [ ] [D83.4](roadmap/december-index.txt#L613) Use high contrast · [August 96 L2760-2761](MASTER-BUILD-SPEC-2026-08.md#L2760-L2761) · [August 159 L3815-3821](MASTER-BUILD-SPEC-2026-08.md#L3815-L3821) · [August B L4407-4413](MASTER-BUILD-SPEC-2026-08.md#L4407-L4413) · [August D63 L5791-5798](MASTER-BUILD-SPEC-2026-08.md#L5791-L5798) · [August D66 L5836-5838](MASTER-BUILD-SPEC-2026-08.md#L5836-L5838) · [August D155 L7180](MASTER-BUILD-SPEC-2026-08.md#L7180)
- [ ] [D83.5](roadmap/december-index.txt#L614) Scale text · [August 39 L1443](MASTER-BUILD-SPEC-2026-08.md#L1443) · [August 95 L2734-2738](MASTER-BUILD-SPEC-2026-08.md#L2734-L2738) · [August 159 L3815-3821](MASTER-BUILD-SPEC-2026-08.md#L3815-L3821) · [August D51 L5581-5583](MASTER-BUILD-SPEC-2026-08.md#L5581-L5583) · [August D63 L5783-5790](MASTER-BUILD-SPEC-2026-08.md#L5783-L5790) · [August D66 L5832-5835](MASTER-BUILD-SPEC-2026-08.md#L5832-L5835) · [August D68 L5858-5864](MASTER-BUILD-SPEC-2026-08.md#L5858-L5864) · [August D155 L7180](MASTER-BUILD-SPEC-2026-08.md#L7180)
- [ ] [D83.6](roadmap/december-index.txt#L615) Replace drag with menu · [August 95 L2734-2738](MASTER-BUILD-SPEC-2026-08.md#L2734-L2738) · [August 159 L3815-3821](MASTER-BUILD-SPEC-2026-08.md#L3815-L3821) · [August D68 L5858-5864](MASTER-BUILD-SPEC-2026-08.md#L5858-L5864) · [August D154 L7169-7174](MASTER-BUILD-SPEC-2026-08.md#L7169-L7174)

### X010 · Accessibility

Check — No essential cue depends solely on movement or sound.

- [ ] [X010.1](roadmap/december-index.txt#L714) Toggle dyslexia-friendly spacing
- [ ] [X010.2](roadmap/december-index.txt#L715) Disable flashing
- [ ] [X010.3](roadmap/december-index.txt#L716) Choose color-safe kits
- [ ] [X010.4](roadmap/december-index.txt#L717) Adjust commentary speed
- [ ] [X010.5](roadmap/december-index.txt#L718) Enable text event cues · [August 96 L2756-2757](MASTER-BUILD-SPEC-2026-08.md#L2756-L2757) · [August 96 L2760-2761](MASTER-BUILD-SPEC-2026-08.md#L2760-L2761)
- [ ] [X010.6](roadmap/december-index.txt#L719) Mute crowd
- [ ] [X010.7](roadmap/december-index.txt#L720) Test sound levels
- [ ] [X010.8](roadmap/december-index.txt#L721) Reset one preference

### X011 · Input

Check — Keyboard users can finish every roster task.

- [ ] [X011.1](roadmap/december-index.txt#L724) Inspect shortcuts · [August 17 L777-781](MASTER-BUILD-SPEC-2026-08.md#L777-L781) · [August 96 L2751-2755](MASTER-BUILD-SPEC-2026-08.md#L2751-L2755) · [August 165 L3967-3972](MASTER-BUILD-SPEC-2026-08.md#L3967-L3972) · [August 167 L4000-4006](MASTER-BUILD-SPEC-2026-08.md#L4000-L4006)
- [ ] [X011.2](roadmap/december-index.txt#L725) Disable single-key actions
- [ ] [X011.3](roadmap/december-index.txt#L726) Swap controller prompts where supported · [August 82 L2472-2478](MASTER-BUILD-SPEC-2026-08.md#L2472-L2478)
- [ ] [X011.4](roadmap/december-index.txt#L727) Adjust hold timing · [August D51 L5585](MASTER-BUILD-SPEC-2026-08.md#L5585)
- [ ] [X011.5](roadmap/december-index.txt#L728) Cancel drag with Escape · [Partial](../src/test/clubLineupUndo.test.tsx) — Club Manager starters can swap by dragging or using the position picker. The XI preview matched the saved change. A delayed click after a swap or a cancellation cannot open the picker. A fresh pointer press or Enter can. Bench dragging, other sports and accessibility still need work.
- [ ] [X011.6](roadmap/december-index.txt#L729) Move by menu · [August 95 L2740-2744](MASTER-BUILD-SPEC-2026-08.md#L2740-L2744) · [August D154 L7169-7174](MASTER-BUILD-SPEC-2026-08.md#L7169-L7174) · [Partial](../src/test/clubLineupUndo.test.tsx) — Club Manager starters can swap by dragging or using the position picker. The XI preview matched the saved change. A delayed click after a swap or a cancellation cannot open the picker. A fresh pointer press or Enter can. Bench dragging, other sports and accessibility still need work.
- [ ] [X011.7](roadmap/december-index.txt#L730) Undo lineup edit · [Partial](../src/components/club-manager/LineupUndo.tsx) — One Club Manager personnel edit can be reversed in Tactics. The original XI persisted after reload at phone and desktop sizes. Changing formation, career or match invalidates the edit. Check other roster editors.
- [ ] [X011.8](roadmap/december-index.txt#L731) Restore focus after popup · [August 95 L2740-2744](MASTER-BUILD-SPEC-2026-08.md#L2740-L2744) · [August 96 L2751-2755](MASTER-BUILD-SPEC-2026-08.md#L2751-L2755) · [August 96 L2759](MASTER-BUILD-SPEC-2026-08.md#L2759) · [August D51 L5576-5580](MASTER-BUILD-SPEC-2026-08.md#L5576-L5580) · [Partial](../src/test/rulesKeyboard.test.tsx) — Wonderkid Factory and Idle Arena keep keyboard focus inside the first-visit rules. Escape, the close button and the play button return focus to How it works. The Soccer Career copy dialog restores focus on cancel. Continue the check across other games.

### X012 · System messages

Check — A repeated request creates one result.

- [ ] [X012.1](roadmap/december-index.txt#L734) See autosave status · [August 0 L28-29](MASTER-BUILD-SPEC-2026-08.md#L28-L29) · [August 127 L3358-3360](MASTER-BUILD-SPEC-2026-08.md#L3358-L3360) · [August 128 L3368-3371](MASTER-BUILD-SPEC-2026-08.md#L3368-L3371) · [August 160 L3839-3843](MASTER-BUILD-SPEC-2026-08.md#L3839-L3843) · [August D17 L4900-4904](MASTER-BUILD-SPEC-2026-08.md#L4900-L4904) · [Partial](../src/test/aussieRulesSaveRecovery.test.tsx) — Aussie Rules keeps the current browser session playable when backup fails, shows a warning and retries on the next action. Both game modes protect another tab’s progress. NBA, NFL, MLB and NHL player setup now reads back changes and offers an explicit retry. A newer setup in another tab takes precedence. Check remaining games and production devices.
- [ ] [X012.2](roadmap/december-index.txt#L735) Retry failed write · [August 127 L3358-3360](MASTER-BUILD-SPEC-2026-08.md#L3358-L3360) · [August 160 L3839-3843](MASTER-BUILD-SPEC-2026-08.md#L3839-L3843) · [August D17 L4900-4904](MASTER-BUILD-SPEC-2026-08.md#L4900-L4904) · [August D17 L4906-4907](MASTER-BUILD-SPEC-2026-08.md#L4906-L4907) · [August D51 L5581-5583](MASTER-BUILD-SPEC-2026-08.md#L5581-L5583) · [August D156 L7186-7190](MASTER-BUILD-SPEC-2026-08.md#L7186-L7190) · [Partial](../src/test/aussieRulesSaveRecovery.test.tsx) — Aussie Rules keeps the current browser session playable when backup fails, shows a warning and retries on the next action. Both game modes protect another tab’s progress. NBA, NFL, MLB and NHL player setup now reads back changes and offers an explicit retry. A newer setup in another tab takes precedence. Check remaining games and production devices.
- [ ] [X012.3](roadmap/december-index.txt#L736) Copy anonymous error code · [August 127 L3349-3351](MASTER-BUILD-SPEC-2026-08.md#L3349-L3351) · [August 127 L3362](MASTER-BUILD-SPEC-2026-08.md#L3362) · [Local tests](../src/test/reportFailure.test.tsx) — Copy the error class and bundled script location from the recovery screen. If the browser blocks copying, select the code for manual copying. Report opens the existing form and sends nothing automatically. The admin queue distinguishes a general error class from an exact frame.
- [ ] [X012.4](roadmap/december-index.txt#L737) Dismiss success toast
- [ ] [X012.5](roadmap/december-index.txt#L738) Expand rules error · [August D51 L5581-5583](MASTER-BUILD-SPEC-2026-08.md#L5581-L5583)
- [ ] [X012.6](roadmap/december-index.txt#L739) Reopen last notice
- [ ] [X012.7](roadmap/december-index.txt#L740) Review conflict versions · [August 0 L28-29](MASTER-BUILD-SPEC-2026-08.md#L28-L29) · [August 4 L194-200](MASTER-BUILD-SPEC-2026-08.md#L194-L200) · [August 129 L3386-3390](MASTER-BUILD-SPEC-2026-08.md#L3386-L3390) · [August 160 L3849-3855](MASTER-BUILD-SPEC-2026-08.md#L3849-L3855) · [August 161 L3900-3903](MASTER-BUILD-SPEC-2026-08.md#L3900-L3903)
- [ ] [X012.8](roadmap/december-index.txt#L741) Retry offline queue · [August 15 L713-719](MASTER-BUILD-SPEC-2026-08.md#L713-L719) · [August 129 L3386-3390](MASTER-BUILD-SPEC-2026-08.md#L3386-L3390) · [August 129 L3392-3394](MASTER-BUILD-SPEC-2026-08.md#L3392-L3394) · [August 160 L3849-3855](MASTER-BUILD-SPEC-2026-08.md#L3849-L3855) · [August D17 L4906-4907](MASTER-BUILD-SPEC-2026-08.md#L4906-L4907)

## Profiles, comparison and data presentation

December [§7](roadmap/december-index.txt#L7) · [§26](roadmap/december-index.txt#L26)

August [13 · Profile system](MASTER-BUILD-SPEC-2026-08.md#L609) · [39 · Squad page](MASTER-BUILD-SPEC-2026-08.md#L1419) · [D66 · Table design](MASTER-BUILD-SPEC-2026-08.md#L5830) · [D69 · Player profile component](MASTER-BUILD-SPEC-2026-08.md#L5868) · [D70 · Team profile component](MASTER-BUILD-SPEC-2026-08.md#L5887)

### D07 · Tables

- [ ] [D07.1](roadmap/december-index.txt#L78) Pin player names · [August 95 L2745](MASTER-BUILD-SPEC-2026-08.md#L2745)
- [ ] [D07.2](roadmap/december-index.txt#L79) Sort by two fields · [August 96 L2758](MASTER-BUILD-SPEC-2026-08.md#L2758) · [August 113 L3083-3086](MASTER-BUILD-SPEC-2026-08.md#L3083-L3086)
- [ ] [D07.3](roadmap/december-index.txt#L80) Switch totals to rates
- [ ] [D07.4](roadmap/december-index.txt#L81) Set minimum sample
- [ ] [D07.5](roadmap/december-index.txt#L82) Save a custom view
- [ ] [D07.6](roadmap/december-index.txt#L83) Compare selected rows · [August 95 L2745](MASTER-BUILD-SPEC-2026-08.md#L2745) · [August 96 L2758](MASTER-BUILD-SPEC-2026-08.md#L2758)

### X004 · Player drawer

Check — Back restores the original minute and scroll position.

- [ ] [X004.1](roadmap/december-index.txt#L654) Open from commentary · [August D69 L5876-5883](MASTER-BUILD-SPEC-2026-08.md#L5876-L5883)
- [ ] [X004.2](roadmap/december-index.txt#L655) Cycle teammates
- [ ] [X004.3](roadmap/december-index.txt#L656) Pin comparison
- [ ] [X004.4](roadmap/december-index.txt#L657) Flip comparison sides
- [ ] [X004.5](roadmap/december-index.txt#L658) Expand full name
- [ ] [X004.6](roadmap/december-index.txt#L659) Inspect data provenance · [August 0 L24-27](MASTER-BUILD-SPEC-2026-08.md#L24-L27) · [August 6 L280-284](MASTER-BUILD-SPEC-2026-08.md#L280-L284) · [August 119 L3173-3177](MASTER-BUILD-SPEC-2026-08.md#L3173-L3177) · [August 171 L4084-4087](MASTER-BUILD-SPEC-2026-08.md#L4084-L4087) · [August B L4309-4318](MASTER-BUILD-SPEC-2026-08.md#L4309-L4318) · [August D79 L6024-6027](MASTER-BUILD-SPEC-2026-08.md#L6024-L6027)
- [ ] [X004.7](roadmap/december-index.txt#L660) Copy sandbox player code
- [ ] [X004.8](roadmap/december-index.txt#L661) Return to event

### X005 · List tools

Check — Bulk action shows the actual number affected across pages.

- [ ] [X005.1](roadmap/december-index.txt#L664) Search without accents · [August 113 L3083-3086](MASTER-BUILD-SPEC-2026-08.md#L3083-L3086) · [August H L7417-7422](MASTER-BUILD-SPEC-2026-08.md#L7417-L7422) · [Partial](../src/test/clubManagerFindPlayer.test.tsx) — Club Manager matches accents and reordered names, lists loans out separately, shows hidden matches and reaches players past the first 50. Search can open the transfer listing, free agency or historical arrivals. The player’s original save is unavailable. Check other lists and the option to exclude loans.
- [ ] [X005.2](roadmap/december-index.txt#L665) Filter multiple positions · [August 6 L265-274](MASTER-BUILD-SPEC-2026-08.md#L265-L274) · [August 113 L3083-3086](MASTER-BUILD-SPEC-2026-08.md#L3083-L3086) · [August D72 L5916-5920](MASTER-BUILD-SPEC-2026-08.md#L5916-L5920) · [August H L7424-7431](MASTER-BUILD-SPEC-2026-08.md#L7424-L7431)
- [ ] [X005.3](roadmap/december-index.txt#L666) Include loans · [Partial](../src/test/clubManagerFindPlayer.test.tsx) — Club Manager matches accents and reordered names, lists loans out separately, shows hidden matches and reaches players past the first 50. Search can open the transfer listing, free agency or historical arrivals. The player’s original save is unavailable. Check other lists and the option to exclude loans.
- [ ] [X005.4](roadmap/december-index.txt#L667) Exclude injured athletes
- [ ] [X005.5](roadmap/december-index.txt#L668) Hide unaffordable targets
- [ ] [X005.6](roadmap/december-index.txt#L669) Choose visible columns · [August 39 L1421-1423](MASTER-BUILD-SPEC-2026-08.md#L1421-L1423) · [August D66 L5832-5835](MASTER-BUILD-SPEC-2026-08.md#L5832-L5835) · [August D67 L5852](MASTER-BUILD-SPEC-2026-08.md#L5852)
- [ ] [X005.7](roadmap/december-index.txt#L670) Reset ordering
- [ ] [X005.8](roadmap/december-index.txt#L671) Select across pages

### X006 · Numbers

Check — A zero denominator renders unavailable, distinct from a real zero.

- [ ] [X006.1](roadmap/december-index.txt#L674) Choose per-90 or per-game
- [ ] [X006.2](roadmap/december-index.txt#L675) Toggle playoffs
- [ ] [X006.3](roadmap/december-index.txt#L676) Split home and away
- [ ] [X006.4](roadmap/december-index.txt#L677) View rolling form · [August 39 L1431](MASTER-BUILD-SPEC-2026-08.md#L1431) · [August 39 L1435-1436](MASTER-BUILD-SPEC-2026-08.md#L1435-L1436) · [August D23 L5006](MASTER-BUILD-SPEC-2026-08.md#L5006) · [Partial](../src/components/club-manager/SquadScreen.tsx) — Club Manager can compare season averages and the most recent five rated appearances. The list reports sample sizes, keeps missing grades last and shows the form adjustment behind the match rating. Check equivalent filters in other sports. On both phone and desktop, three starters rated 78 showed 80, 76 and 78 in Squad and Tactics. The last player had only two ratings. The base ratings, grades and values survived reload. Replaying 48 fixtures at three levels of form changed 28 scorelines and seven outcomes. All 1,584 individual form records matched the squad and sale estimate. A repeat and the combined branches produced identical totals.
- [ ] [X006.5](roadmap/december-index.txt#L678) Remove garbage time where defined
- [ ] [X006.6](roadmap/december-index.txt#L679) Inspect denominator · [August 39 L1431](MASTER-BUILD-SPEC-2026-08.md#L1431)
- [ ] [X006.7](roadmap/december-index.txt#L680) Explain rounding
- [ ] [X006.8](roadmap/december-index.txt#L681) Export selected rows

## Latency, performance and rendering

December [§26](roadmap/december-index.txt#L26) · [§28](roadmap/december-index.txt#L28)

August [94 · Performance](MASTER-BUILD-SPEC-2026-08.md#L2713) · [126 · Performance acceptance](MASTER-BUILD-SPEC-2026-08.md#L3334) · [D49 · Performance budget](MASTER-BUILD-SPEC-2026-08.md#L5537) · [D50 · Game engine code split](MASTER-BUILD-SPEC-2026-08.md#L5551)

### X118 · Performance

Check — A presentation downgrade cannot alter simulation results.

- [ ] [X118.1](roadmap/december-index.txt#L1794) Choose low-effects mode · [August 94 L2726-2728](MASTER-BUILD-SPEC-2026-08.md#L2726-L2728)
- [ ] [X118.2](roadmap/december-index.txt#L1795) Turn off autoplay
- [ ] [X118.3](roadmap/december-index.txt#L1796) Set compact feed
- [ ] [X118.4](roadmap/december-index.txt#L1797) Limit visible history
- [ ] [X118.5](roadmap/december-index.txt#L1798) Pause background sim
- [ ] [X118.6](roadmap/december-index.txt#L1799) Reduce crowd detail · [August 94 L2726-2728](MASTER-BUILD-SPEC-2026-08.md#L2726-L2728)
- [ ] [X118.7](roadmap/december-index.txt#L1800) Load older records on demand
- [ ] [X118.8](roadmap/december-index.txt#L1801) Inspect sync progress

## Shared season clock, calendars and simulations

December [§4](roadmap/december-index.txt#L4) · [§5](roadmap/december-index.txt#L5) · [§10](roadmap/december-index.txt#L10) · [§16](roadmap/december-index.txt#L16)

August [4 · Development strategy: reusable engines](MASTER-BUILD-SPEC-2026-08.md#L166) · [6 · Shared data model (player, team, league, season, competition)](MASTER-BUILD-SPEC-2026-08.md#L251) · [91 · Cross-platform career pipeline](MASTER-BUILD-SPEC-2026-08.md#L2653) · [157 · Scheduling](MASTER-BUILD-SPEC-2026-08.md#L3780) · [166 · Definition of Done, Simulation](MASTER-BUILD-SPEC-2026-08.md#L3979) · [D1 · Domain Model Overview](MASTER-BUILD-SPEC-2026-08.md#L4463) · [D21 · World Simulation](MASTER-BUILD-SPEC-2026-08.md#L4959) · [D22 · Simulation Determinism](MASTER-BUILD-SPEC-2026-08.md#L4980) · [D23 · Match Simulation Model](MASTER-BUILD-SPEC-2026-08.md#L4997) · [D24 · Event Probability Model](MASTER-BUILD-SPEC-2026-08.md#L5027) · [D153 · Server time](MASTER-BUILD-SPEC-2026-08.md#L7156)

### D04 · Control depth

- [ ] [D04.1](roadmap/december-index.txt#L57) Choose player or front office · [August D45 L5475-5480](MASTER-BUILD-SPEC-2026-08.md#L5475-L5480)
- [ ] [D04.2](roadmap/december-index.txt#L58) Delegate routine tasks
- [ ] [D04.3](roadmap/december-index.txt#L59) Set stop conditions
- [ ] [D04.4](roadmap/december-index.txt#L60) Choose text or visual recap · [August A L4263-4270](MASTER-BUILD-SPEC-2026-08.md#L4263-L4270)
- [ ] [D04.5](roadmap/december-index.txt#L61) Toggle hidden scouting
- [ ] [D04.6](roadmap/december-index.txt#L62) Change units and date format

### D08 · Calendar

- [ ] [D08.1](roadmap/december-index.txt#L85) View week or month
- [ ] [D08.2](roadmap/december-index.txt#L86) Inspect travel load
- [ ] [D08.3](roadmap/december-index.txt#L87) Reserve rest days
- [ ] [D08.4](roadmap/december-index.txt#L88) Jump to transfer window · [August D135 L6896-6900](MASTER-BUILD-SPEC-2026-08.md#L6896-L6900)
- [ ] [D08.5](roadmap/december-index.txt#L89) Sim to selected event · [August D21 L4961-4965](MASTER-BUILD-SPEC-2026-08.md#L4961-L4965) · [August D135 L6890-6895](MASTER-BUILD-SPEC-2026-08.md#L6890-L6895)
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

December [§12](roadmap/december-index.txt#L12) · [§14](roadmap/december-index.txt#L14) · [§15](roadmap/december-index.txt#L15)

August [58 · Draft night presentation](MASTER-BUILD-SPEC-2026-08.md#L1910) · [59 · Front office engine, universal](MASTER-BUILD-SPEC-2026-08.md#L1936) · [69 · Universal draft engine](MASTER-BUILD-SPEC-2026-08.md#L2161) · [141 · New game idea: Trade Machine](MASTER-BUILD-SPEC-2026-08.md#L3587) · [142 · New game idea: Draft Steal](MASTER-BUILD-SPEC-2026-08.md#L3601) · [D101 · Universal draft engine UI](MASTER-BUILD-SPEC-2026-08.md#L6352)

### D30 · Draft board

- [ ] [D30.1](roadmap/december-index.txt#L239) Rank by tier · [August 58 L1924-1927](MASTER-BUILD-SPEC-2026-08.md#L1924-L1927) · [August 60 L1965-1966](MASTER-BUILD-SPEC-2026-08.md#L1965-L1966) · [August 142 L3603-3605](MASTER-BUILD-SPEC-2026-08.md#L3603-L3605)
- [ ] [D30.2](roadmap/december-index.txt#L240) Flag medical uncertainty
- [ ] [D30.3](roadmap/december-index.txt#L241) Compare combine with film · [August 58 L1924-1927](MASTER-BUILD-SPEC-2026-08.md#L1924-L1927) · [August 145 L3634-3641](MASTER-BUILD-SPEC-2026-08.md#L3634-L3641)
- [ ] [D30.4](roadmap/december-index.txt#L242) Run mock draft
- [ ] [D30.5](roadmap/december-index.txt#L243) Estimate availability
- [ ] [D30.6](roadmap/december-index.txt#L244) Queue fallback picks · [August 59 L1941-1942](MASTER-BUILD-SPEC-2026-08.md#L1941-L1942)

### D31 · Draft night

- [ ] [D31.1](roadmap/december-index.txt#L246) Trade up or down · [August 3 L141-145](MASTER-BUILD-SPEC-2026-08.md#L141-L145) · [August 59 L1941-1942](MASTER-BUILD-SPEC-2026-08.md#L1941-L1942) · [August 61 L1981](MASTER-BUILD-SPEC-2026-08.md#L1981)
- [ ] [D31.2](roadmap/december-index.txt#L247) Shop current pick · [August 61 L1981](MASTER-BUILD-SPEC-2026-08.md#L1981)
- [ ] [D31.3](roadmap/december-index.txt#L248) Pause on target selection · [August 58 L1920-1923](MASTER-BUILD-SPEC-2026-08.md#L1920-L1923) · [August 58 L1932-1932](MASTER-BUILD-SPEC-2026-08.md#L1932)
- [ ] [D31.4](roadmap/december-index.txt#L249) Select best fit · [August 58 L1920-1923](MASTER-BUILD-SPEC-2026-08.md#L1920-L1923) · [August 60 L1965-1966](MASTER-BUILD-SPEC-2026-08.md#L1965-L1966) · [August 61 L1981](MASTER-BUILD-SPEC-2026-08.md#L1981) · [August 62 L2008](MASTER-BUILD-SPEC-2026-08.md#L2008) · [August 63 L2022](MASTER-BUILD-SPEC-2026-08.md#L2022)
- [ ] [D31.5](roadmap/december-index.txt#L250) Delegate later rounds · [August 58 L1928-1930](MASTER-BUILD-SPEC-2026-08.md#L1928-L1930)
- [ ] [D31.6](roadmap/december-index.txt#L251) Review class after three seasons · [August 61 L1981](MASTER-BUILD-SPEC-2026-08.md#L1981)

### D32 · Trade finder

- [ ] [D32.1](roadmap/december-index.txt#L253) Shop a player or package · [August 59 L1941-1942](MASTER-BUILD-SPEC-2026-08.md#L1941-L1942) · [August 61 L1989](MASTER-BUILD-SPEC-2026-08.md#L1989) · [August 141 L3589-3593](MASTER-BUILD-SPEC-2026-08.md#L3589-L3593) · [August D34 L5272-5277](MASTER-BUILD-SPEC-2026-08.md#L5272-L5277) · [Partial](../scripts/qa/clubManagerBuyerBrowser.mjs) — Shop one listed player each transfer week. A £14.6m offer for Keane Lewis-Potter in the browser test left £11.7m after a sell-on clause, with the balance and roster retained after reload. In 36 simulated summer windows per ruleset the new AI avoided eight budget overruns and two immediate resales seen in the earlier rules. Multi-player packages, picks and other sports are still open.
- [ ] [D32.2](roadmap/december-index.txt#L254) Ask what a target costs · [August 61 L1989](MASTER-BUILD-SPEC-2026-08.md#L1989) · [Partial](../src/lib/clubManager.ts) — In Club Manager the transfer approach quotes a selling fee, a rivalry floor for protected transfers and expected wage pressure. The sale finder gives the reverse view for a listed player. Asking about a complete trade package across other sports remains open.
- [ ] [D32.3](roadmap/december-index.txt#L255) Lock protected assets · [August 61 L1989](MASTER-BUILD-SPEC-2026-08.md#L1989)
- [ ] [D32.4](roadmap/december-index.txt#L256) Require a position back · [August 61 L1989](MASTER-BUILD-SPEC-2026-08.md#L1989)
- [ ] [D32.5](roadmap/december-index.txt#L257) Compare legal packages · [August 59 L1941-1942](MASTER-BUILD-SPEC-2026-08.md#L1941-L1942) · [August 60 L1963-1963](MASTER-BUILD-SPEC-2026-08.md#L1963) · [August 61 L1989](MASTER-BUILD-SPEC-2026-08.md#L1989) · [August 141 L3589-3593](MASTER-BUILD-SPEC-2026-08.md#L3589-L3593) · [Partial](../src/test/clubManagerBuyerFinder.test.tsx) — Compare three asking prices at the same club. See interest, sell-on deductions and net fees with or without a summer buyback. Refused fees identify a clause or budget limit. Recheck the option, player registration and terms on acceptance. Multi-asset trades and draft rights remain open.
- [ ] [D32.6](roadmap/december-index.txt#L258) Save a search alert · [August D126 L6741-6748](MASTER-BUILD-SPEC-2026-08.md#L6741-L6748)

### D33 · Trade desk

- [ ] [D33.1](roadmap/december-index.txt#L260) Include eligible bench players
- [ ] [D33.2](roadmap/december-index.txt#L261) Include picks where permitted · [August 59 L1941-1942](MASTER-BUILD-SPEC-2026-08.md#L1941-L1942) · [August 141 L3594-3595](MASTER-BUILD-SPEC-2026-08.md#L3594-L3595)
- [ ] [D33.3](roadmap/december-index.txt#L262) Route a third team · [August 60 L1963-1963](MASTER-BUILD-SPEC-2026-08.md#L1963)
- [ ] [D33.4](roadmap/december-index.txt#L263) Set protections · [August 141 L3594-3595](MASTER-BUILD-SPEC-2026-08.md#L3594-L3595)
- [ ] [D33.5](roadmap/december-index.txt#L264) Request a counter · [August D31 L5230-5233](MASTER-BUILD-SPEC-2026-08.md#L5230-L5233) · [August D33 L5259-5264](MASTER-BUILD-SPEC-2026-08.md#L5259-L5264)
- [ ] [D33.6](roadmap/december-index.txt#L265) Withdraw before acceptance

## Basketball careers and front offices

December [§22](roadmap/december-index.txt#L22)

August [60 · NBA Front Office](MASTER-BUILD-SPEC-2026-08.md#L1957) · [64 · WNBA expansion](MASTER-BUILD-SPEC-2026-08.md#L2031) · [84 · Basketball arcade](MASTER-BUILD-SPEC-2026-08.md#L2528) · [D96 · NBA career interactive loop](MASTER-BUILD-SPEC-2026-08.md#L6260) · [D100 · WNBA career](MASTER-BUILD-SPEC-2026-08.md#L6337)

### D49 · Rotation

- [ ] [D49.1](roadmap/december-index.txt#L372) Allocate minutes by quarter · [August 60 L1967-1968](MASTER-BUILD-SPEC-2026-08.md#L1967-L1968)
- [ ] [D49.2](roadmap/december-index.txt#L373) Stagger stars / [X038.6](roadmap/december-index.txt#L999) Stagger playmakers · [August 60 L1967-1968](MASTER-BUILD-SPEC-2026-08.md#L1967-L1968)
- [ ] [D49.3](roadmap/december-index.txt#L374) Choose closing five · [August 60 L1967-1968](MASTER-BUILD-SPEC-2026-08.md#L1967-L1968)
- [ ] [D49.4](roadmap/december-index.txt#L375) Set switch coverage
- [ ] [D49.5](roadmap/december-index.txt#L376) Assign shot priorities
- [ ] [D49.6](roadmap/december-index.txt#L377) Review five-player net ratings · [August 60 L1971-1971](MASTER-BUILD-SPEC-2026-08.md#L1971)

### D50 · Front office

- [ ] [D50.1](roadmap/december-index.txt#L379) Inspect salary matching · [August 60 L1959-1961](MASTER-BUILD-SPEC-2026-08.md#L1959-L1961) · [August 60 L1963-1963](MASTER-BUILD-SPEC-2026-08.md#L1963)
- [ ] [D50.2](roadmap/december-index.txt#L380) Forecast tax cost · [August 60 L1959-1961](MASTER-BUILD-SPEC-2026-08.md#L1959-L1961)
- [ ] [D50.3](roadmap/december-index.txt#L381) Use permitted exceptions · [August 60 L1959-1961](MASTER-BUILD-SPEC-2026-08.md#L1959-L1961)
- [ ] [D50.4](roadmap/december-index.txt#L382) Protect a future pick · [August 60 L1963-1963](MASTER-BUILD-SPEC-2026-08.md#L1963)
- [ ] [D50.5](roadmap/december-index.txt#L383) Choose option decisions · [August 60 L1962-1962](MASTER-BUILD-SPEC-2026-08.md#L1962)
- [ ] [D50.6](roadmap/december-index.txt#L384) Track draft lottery odds · [August 60 L1965-1966](MASTER-BUILD-SPEC-2026-08.md#L1965-L1966)

### X035 · Shot profile

Check — Map totals reconcile with field-goal attempts.

- [ ] [X035.1](roadmap/december-index.txt#L964) Inspect rim attempts
- [ ] [X035.2](roadmap/december-index.txt#L965) Compare midrange zones
- [ ] [X035.3](roadmap/december-index.txt#L966) View corner threes
- [ ] [X035.4](roadmap/december-index.txt#L967) Separate pull-ups · [August D96 L6271-6275](MASTER-BUILD-SPEC-2026-08.md#L6271-L6275)
- [ ] [X035.5](roadmap/december-index.txt#L968) Separate catch-and-shoot
- [ ] [X035.6](roadmap/december-index.txt#L969) Filter contested looks
- [ ] [X035.7](roadmap/december-index.txt#L970) Track assisted makes · [August 60 L1971-1971](MASTER-BUILD-SPEC-2026-08.md#L1971)
- [ ] [X035.8](roadmap/december-index.txt#L971) Inspect late-clock misses

### X036 · Offense

Check — A four-out lineup creates a measurable spacing tradeoff.

- [ ] [X036.1](roadmap/december-index.txt#L974) Call high screen · [August D96 L6271-6275](MASTER-BUILD-SPEC-2026-08.md#L6271-L6275)
- [ ] [X036.2](roadmap/december-index.txt#L975) Choose roll or pop · [August D96 L6271-6275](MASTER-BUILD-SPEC-2026-08.md#L6271-L6275)
- [ ] [X036.3](roadmap/december-index.txt#L976) Use handoff
- [ ] [X036.4](roadmap/december-index.txt#L977) Request isolation
- [ ] [X036.5](roadmap/december-index.txt#L978) Run off-ball curl
- [ ] [X036.6](roadmap/december-index.txt#L979) Set transition pace
- [ ] [X036.7](roadmap/december-index.txt#L980) Set crash priority
- [ ] [X036.8](roadmap/december-index.txt#L981) Pick final-shot option

### X037 · Defense

Check — A defensive adjustment changes both coverage and available shots.

- [ ] [X037.1](roadmap/december-index.txt#L984) Switch screens · [August D96 L6271-6275](MASTER-BUILD-SPEC-2026-08.md#L6271-L6275)
- [ ] [X037.2](roadmap/december-index.txt#L985) Drop the big
- [ ] [X037.3](roadmap/december-index.txt#L986) Hedge and recover
- [ ] [X037.4](roadmap/december-index.txt#L987) Trap ball handler
- [ ] [X037.5](roadmap/december-index.txt#L988) Deny catch
- [ ] [X037.6](roadmap/december-index.txt#L989) Help from weak side
- [ ] [X037.7](roadmap/december-index.txt#L990) Choose zone
- [ ] [X037.8](roadmap/december-index.txt#L991) Protect fouling starter

### X038 · Rotation detail

Check — Team minutes equal five times elapsed game minutes including overtime.

- [ ] [X038.1](roadmap/december-index.txt#L994) Set stint length · [August 60 L1967-1968](MASTER-BUILD-SPEC-2026-08.md#L1967-L1968)
- [ ] [X038.2](roadmap/december-index.txt#L995) Save small-ball unit
- [ ] [X038.3](roadmap/december-index.txt#L996) Choose inbounder
- [ ] [X038.4](roadmap/december-index.txt#L997) Select foul shooter when rules allow
- [ ] [X038.5](roadmap/december-index.txt#L998) Set foul trouble threshold
- [ ] [X038.7](roadmap/december-index.txt#L1000) Plan overtime group · [August 60 L1967-1968](MASTER-BUILD-SPEC-2026-08.md#L1967-L1968)
- [ ] [X038.8](roadmap/december-index.txt#L1001) Set reserve blowout minutes · [August 60 L1967-1968](MASTER-BUILD-SPEC-2026-08.md#L1967-L1968)

Shared decisions · X038.6 → D49.2

### X039 · Management

Check — Releasing a hold updates spending room and lost rights together.

- [ ] [X039.1](roadmap/december-index.txt#L1004) Inspect cap holds · [August 60 L1959-1961](MASTER-BUILD-SPEC-2026-08.md#L1959-L1961) · [August 60 L1964-1964](MASTER-BUILD-SPEC-2026-08.md#L1964)
- [ ] [X039.2](roadmap/december-index.txt#L1005) Review restricted bids · [August 60 L1964-1964](MASTER-BUILD-SPEC-2026-08.md#L1964)
- [ ] [X039.3](roadmap/december-index.txt#L1006) Match offer sheet · [August 60 L1964-1964](MASTER-BUILD-SPEC-2026-08.md#L1964)
- [ ] [X039.4](roadmap/december-index.txt#L1007) Renounce eligible rights · [August 60 L1959-1961](MASTER-BUILD-SPEC-2026-08.md#L1959-L1961) · [August 60 L1964-1964](MASTER-BUILD-SPEC-2026-08.md#L1964)
- [ ] [X039.5](roadmap/december-index.txt#L1008) Choose rookie option · [August 60 L1962-1962](MASTER-BUILD-SPEC-2026-08.md#L1962)
- [ ] [X039.6](roadmap/december-index.txt#L1009) Inspect pick swaps · [August 60 L1963-1963](MASTER-BUILD-SPEC-2026-08.md#L1963)
- [ ] [X039.7](roadmap/december-index.txt#L1010) Review trade restrictions · [August 60 L1963-1963](MASTER-BUILD-SPEC-2026-08.md#L1963)
- [ ] [X039.8](roadmap/december-index.txt#L1011) Track two-way availability

### X040 · League customization

Check — Expansion preserves each protected player and future pick once.

- [ ] [X040.1](roadmap/december-index.txt#L1014) Choose fantasy draft · [August 69 L2163-2171](MASTER-BUILD-SPEC-2026-08.md#L2163-L2171)
- [ ] [X040.2](roadmap/december-index.txt#L1015) Seed lottery · [August 60 L1965-1966](MASTER-BUILD-SPEC-2026-08.md#L1965-L1966)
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

August [61 · NFL Front Office](MASTER-BUILD-SPEC-2026-08.md#L1977) · [85 · Football arcade](MASTER-BUILD-SPEC-2026-08.md#L2540) · [D97 · NFL career interactive loop](MASTER-BUILD-SPEC-2026-08.md#L6279)

### D51 · Roster

- [ ] [D51.1](roadmap/december-index.txt#L386) Build special teams depth · [August 61 L1985](MASTER-BUILD-SPEC-2026-08.md#L1985)
- [ ] [D51.2](roadmap/december-index.txt#L387) Choose practice squad · [August 61 L1985](MASTER-BUILD-SPEC-2026-08.md#L1985)
- [ ] [D51.3](roadmap/december-index.txt#L388) Review bonus allocation · [August 61 L1979-1980](MASTER-BUILD-SPEC-2026-08.md#L1979-L1980)
- [ ] [D51.4](roadmap/december-index.txt#L389) Restructure eligible deals · [August 61 L1979-1980](MASTER-BUILD-SPEC-2026-08.md#L1979-L1980)
- [ ] [D51.5](roadmap/december-index.txt#L390) Project dead money · [August 61 L1979-1980](MASTER-BUILD-SPEC-2026-08.md#L1979-L1980)
- [ ] [D51.6](roadmap/december-index.txt#L391) Compare positional spending · [August 61 L1979-1980](MASTER-BUILD-SPEC-2026-08.md#L1979-L1980)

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
- [ ] [X042.4](roadmap/december-index.txt#L1037) Set hot route · [August D97 L6281-6285](MASTER-BUILD-SPEC-2026-08.md#L6281-L6285)
- [ ] [X042.5](roadmap/december-index.txt#L1038) Shift formation
- [ ] [X042.6](roadmap/december-index.txt#L1039) Motion receiver
- [ ] [X042.7](roadmap/december-index.txt#L1040) Choose cadence
- [ ] [X042.8](roadmap/december-index.txt#L1041) Flip run direction

### X043 · Protection

Check — Extra protection reduces eligible routes.

- [ ] [X043.1](roadmap/december-index.txt#L1044) Slide left
- [ ] [X043.2](roadmap/december-index.txt#L1045) Slide right
- [ ] [X043.3](roadmap/december-index.txt#L1046) Identify pressure threat · [August D97 L6281-6285](MASTER-BUILD-SPEC-2026-08.md#L6281-L6285)
- [ ] [X043.4](roadmap/december-index.txt#L1047) Assign back to block
- [ ] [X043.5](roadmap/december-index.txt#L1048) Keep tight end in
- [ ] [X043.6](roadmap/december-index.txt#L1049) Double an edge
- [ ] [X043.7](roadmap/december-index.txt#L1050) Set quick outlet
- [ ] [X043.8](roadmap/december-index.txt#L1051) Change snap timing

### X044 · Defense

Check — Coverage diagram identifies every responsibility.

- [ ] [X044.1](roadmap/december-index.txt#L1054) Set man or zone
- [ ] [X044.2](roadmap/december-index.txt#L1055) Disguise shell
- [ ] [X044.3](roadmap/december-index.txt#L1056) Choose press depth · [August D97 L6286-6287](MASTER-BUILD-SPEC-2026-08.md#L6286-L6287)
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
- [ ] [X045.5](roadmap/december-index.txt#L1068) Aim punt · [August 85 L2546-2549](MASTER-BUILD-SPEC-2026-08.md#L2546-L2549) · [August D97 L6286-6287](MASTER-BUILD-SPEC-2026-08.md#L6286-L6287)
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

- [ ] [X047.1](roadmap/december-index.txt#L1084) Assign slot receiver · [August 61 L1985](MASTER-BUILD-SPEC-2026-08.md#L1985)
- [ ] [X047.2](roadmap/december-index.txt#L1085) Set receiving back · [August 61 L1985](MASTER-BUILD-SPEC-2026-08.md#L1985)
- [ ] [X047.3](roadmap/december-index.txt#L1086) Choose goal-line back · [August 61 L1985](MASTER-BUILD-SPEC-2026-08.md#L1985)
- [ ] [X047.4](roadmap/december-index.txt#L1087) Rotate rush ends · [August 61 L1985](MASTER-BUILD-SPEC-2026-08.md#L1985)
- [ ] [X047.5](roadmap/december-index.txt#L1088) Set slot corner · [August 61 L1985](MASTER-BUILD-SPEC-2026-08.md#L1985)
- [ ] [X047.6](roadmap/december-index.txt#L1089) Choose long snapper · [August 61 L1985](MASTER-BUILD-SPEC-2026-08.md#L1985)
- [ ] [X047.7](roadmap/december-index.txt#L1090) Designate backup returner · [August 61 L1985](MASTER-BUILD-SPEC-2026-08.md#L1985)
- [ ] [X047.8](roadmap/december-index.txt#L1091) Pick emergency quarterback · [August 61 L1985](MASTER-BUILD-SPEC-2026-08.md#L1985)

### X048 · Contract desk

Check — A restructured deal preserves owed amounts unless renegotiated.

- [ ] [X048.1](roadmap/december-index.txt#L1094) Inspect signing bonus · [August 61 L1986](MASTER-BUILD-SPEC-2026-08.md#L1986)
- [ ] [X048.2](roadmap/december-index.txt#L1095) Compare cap by year · [August 61 L1979-1980](MASTER-BUILD-SPEC-2026-08.md#L1979-L1980)
- [ ] [X048.3](roadmap/december-index.txt#L1096) Preview release timing · [August 61 L1986](MASTER-BUILD-SPEC-2026-08.md#L1986)
- [ ] [X048.4](roadmap/december-index.txt#L1097) Review rollover room · [August 61 L1979-1980](MASTER-BUILD-SPEC-2026-08.md#L1979-L1980)
- [ ] [X048.5](roadmap/december-index.txt#L1098) Choose eligible tag · [August 61 L1984](MASTER-BUILD-SPEC-2026-08.md#L1984)
- [ ] [X048.6](roadmap/december-index.txt#L1099) Set tender · [August 61 L1982](MASTER-BUILD-SPEC-2026-08.md#L1982)
- [ ] [X048.7](roadmap/december-index.txt#L1100) Track guarantees vesting · [August 61 L1986](MASTER-BUILD-SPEC-2026-08.md#L1986) · [August D97 L6293-6296](MASTER-BUILD-SPEC-2026-08.md#L6293-L6296)
- [ ] [X048.8](roadmap/december-index.txt#L1101) Review compensatory projection · [August 61 L1982](MASTER-BUILD-SPEC-2026-08.md#L1982)

### X049 · Draft combine

Check — Scouting reduces uncertainty without editing underlying talent.

- [ ] [X049.1](roadmap/december-index.txt#L1104) Inspect sprint split · [August 61 L1987-1988](MASTER-BUILD-SPEC-2026-08.md#L1987-L1988)
- [ ] [X049.2](roadmap/december-index.txt#L1105) Watch agility results · [August 61 L1987-1988](MASTER-BUILD-SPEC-2026-08.md#L1987-L1988)
- [ ] [X049.3](roadmap/december-index.txt#L1106) Check measurements · [August 61 L1987-1988](MASTER-BUILD-SPEC-2026-08.md#L1987-L1988)
- [ ] [X049.4](roadmap/december-index.txt#L1107) Compare positional rank · [August 61 L1981](MASTER-BUILD-SPEC-2026-08.md#L1981)
- [ ] [X049.5](roadmap/december-index.txt#L1108) Schedule private visit
- [ ] [X049.6](roadmap/december-index.txt#L1109) Ask interview question
- [ ] [X049.7](roadmap/december-index.txt#L1110) Flag scheme mismatch
- [ ] [X049.8](roadmap/december-index.txt#L1111) Track projection movement · [August D97 L6289-6292](MASTER-BUILD-SPEC-2026-08.md#L6289-L6292)

## College football and recruiting

December [§21](roadmap/december-index.txt#L21)

August [57 · College Football Dynasty 2.0](MASTER-BUILD-SPEC-2026-08.md#L1877) · [D91 · College dynasty atmosphere](MASTER-BUILD-SPEC-2026-08.md#L6191) · [D92 · College recruiting](MASTER-BUILD-SPEC-2026-08.md#L6206) · [D93 · CFB custom schedule](MASTER-BUILD-SPEC-2026-08.md#L6226) · [D94 · College TV rights](MASTER-BUILD-SPEC-2026-08.md#L6239) · [D95 · Academic system](MASTER-BUILD-SPEC-2026-08.md#L6252)

### D53 · Recruiting

- [ ] [D53.1](roadmap/december-index.txt#L400) Build regional pipelines · [August 57 L1881-1882](MASTER-BUILD-SPEC-2026-08.md#L1881-L1882) · [August D92 L6208-6214](MASTER-BUILD-SPEC-2026-08.md#L6208-L6214)
- [ ] [D53.2](roadmap/december-index.txt#L401) Allocate contact hours · [August 57 L1881-1882](MASTER-BUILD-SPEC-2026-08.md#L1881-L1882)
- [ ] [D53.3](roadmap/december-index.txt#L402) Discover dealbreakers · [August 57 L1881-1882](MASTER-BUILD-SPEC-2026-08.md#L1881-L1882) · [August D92 L6208-6214](MASTER-BUILD-SPEC-2026-08.md#L6208-L6214)
- [ ] [D53.4](roadmap/december-index.txt#L403) Pair complementary visits · [August 57 L1881-1882](MASTER-BUILD-SPEC-2026-08.md#L1881-L1882)
- [ ] [D53.5](roadmap/december-index.txt#L404) Offer scholarships · [August 57 L1887-1887](MASTER-BUILD-SPEC-2026-08.md#L1887)
- [ ] [D53.6](roadmap/december-index.txt#L405) Monitor a commitment flip · [August 57 L1881-1882](MASTER-BUILD-SPEC-2026-08.md#L1881-L1882)

### D54 · Campus

- [ ] [D54.1](roadmap/december-index.txt#L407) Balance study and training · [August 57 L1885-1886](MASTER-BUILD-SPEC-2026-08.md#L1885-L1886) · [August D95 L6254-6256](MASTER-BUILD-SPEC-2026-08.md#L6254-L6256)
- [ ] [D54.2](roadmap/december-index.txt#L408) Check eligibility · [August 57 L1885-1886](MASTER-BUILD-SPEC-2026-08.md#L1885-L1886) · [August D95 L6254-6256](MASTER-BUILD-SPEC-2026-08.md#L6254-L6256)
- [ ] [D54.3](roadmap/december-index.txt#L409) Track redshirt appearances · [August 57 L1885-1886](MASTER-BUILD-SPEC-2026-08.md#L1885-L1886)
- [ ] [D54.4](roadmap/december-index.txt#L410) Discuss transfer interest · [August 57 L1884-1884](MASTER-BUILD-SPEC-2026-08.md#L1884)
- [ ] [D54.5](roadmap/december-index.txt#L411) Recruit from the portal · [August 57 L1884-1884](MASTER-BUILD-SPEC-2026-08.md#L1884)
- [ ] [D54.6](roadmap/december-index.txt#L412) Follow graduates into a draft world · [August 58 L1912-1918](MASTER-BUILD-SPEC-2026-08.md#L1912-L1918) · [August D97 L6289-6292](MASTER-BUILD-SPEC-2026-08.md#L6289-L6292)

### X050 · High school pathway

Check — A low-ranked start has a path through playing time.

- [ ] [X050.1](roadmap/december-index.txt#L1114) Pick hometown
- [ ] [X050.2](roadmap/december-index.txt#L1115) Choose school level
- [ ] [X050.3](roadmap/december-index.txt#L1116) Select recruiting target
- [ ] [X050.4](roadmap/december-index.txt#L1117) Play key drives · [August D97 L6289-6292](MASTER-BUILD-SPEC-2026-08.md#L6289-L6292)
- [ ] [X050.5](roadmap/december-index.txt#L1118) Build highlight reel
- [ ] [X050.6](roadmap/december-index.txt#L1119) Attend camp
- [ ] [X050.7](roadmap/december-index.txt#L1120) Compare early offers · [August D97 L6289-6292](MASTER-BUILD-SPEC-2026-08.md#L6289-L6292)
- [ ] [X050.8](roadmap/december-index.txt#L1121) Choose signing day announcement

### X051 · College weekly budget

Check — A missed threshold shows the actual rule and next opportunity.

- [ ] [X051.1](roadmap/december-index.txt#L1124) Study for exams · [August 57 L1885-1886](MASTER-BUILD-SPEC-2026-08.md#L1885-L1886)
- [ ] [X051.2](roadmap/december-index.txt#L1125) Meet tutor · [August 57 L1885-1886](MASTER-BUILD-SPEC-2026-08.md#L1885-L1886) · [August D95 L6254-6256](MASTER-BUILD-SPEC-2026-08.md#L6254-L6256)
- [ ] [X051.3](roadmap/december-index.txt#L1126) Attend film room
- [ ] [X051.4](roadmap/december-index.txt#L1127) Build campus profile
- [ ] [X051.5](roadmap/december-index.txt#L1128) Join community appearance
- [ ] [X051.6](roadmap/december-index.txt#L1129) Reserve recovery
- [ ] [X051.7](roadmap/december-index.txt#L1130) Review eligibility warning · [August 57 L1885-1886](MASTER-BUILD-SPEC-2026-08.md#L1885-L1886) · [August D95 L6254-6256](MASTER-BUILD-SPEC-2026-08.md#L6254-L6256)
- [ ] [X051.8](roadmap/december-index.txt#L1131) Apply for early graduation

### X052 · Recruiting board

Check — A withdrawn offer correctly releases only its own allocation.

- [ ] [X052.1](roadmap/december-index.txt#L1134) Filter uncommitted athletes · [August 57 L1881-1882](MASTER-BUILD-SPEC-2026-08.md#L1881-L1882) · [August D92 L6218-6222](MASTER-BUILD-SPEC-2026-08.md#L6218-L6222)
- [ ] [X052.2](roadmap/december-index.txt#L1135) Compare family priorities · [August D92 L6208-6214](MASTER-BUILD-SPEC-2026-08.md#L6208-L6214)
- [ ] [X052.3](roadmap/december-index.txt#L1136) Send staff visit · [August 3 L141-145](MASTER-BUILD-SPEC-2026-08.md#L141-L145) · [August 57 L1881-1882](MASTER-BUILD-SPEC-2026-08.md#L1881-L1882)
- [ ] [X052.4](roadmap/december-index.txt#L1137) Pitch playing time · [August 57 L1881-1882](MASTER-BUILD-SPEC-2026-08.md#L1881-L1882)
- [ ] [X052.5](roadmap/december-index.txt#L1138) Withdraw pitch
- [ ] [X052.6](roadmap/december-index.txt#L1139) Schedule rivalry weekend · [August 57 L1891-1892](MASTER-BUILD-SPEC-2026-08.md#L1891-L1892) · [August D91 L6193-6197](MASTER-BUILD-SPEC-2026-08.md#L6193-L6197)
- [ ] [X052.7](roadmap/december-index.txt#L1140) Track scholarship count · [August 57 L1887-1887](MASTER-BUILD-SPEC-2026-08.md#L1887)
- [ ] [X052.8](roadmap/december-index.txt#L1141) Read commitment risk

### X053 · Dynasty

Check — Generated schedules avoid duplicate and impossible fixtures.

- [ ] [X053.1](roadmap/december-index.txt#L1144) Choose coordinator start · [August 57 L1896-1897](MASTER-BUILD-SPEC-2026-08.md#L1896-L1897)
- [ ] [X053.2](roadmap/december-index.txt#L1145) Track coaching tree · [August 57 L1896-1897](MASTER-BUILD-SPEC-2026-08.md#L1896-L1897)
- [ ] [X053.3](roadmap/december-index.txt#L1146) Protect rivalry week · [August 57 L1888-1890](MASTER-BUILD-SPEC-2026-08.md#L1888-L1890) · [August 57 L1891-1892](MASTER-BUILD-SPEC-2026-08.md#L1891-L1892) · [August 57 L1899-1904](MASTER-BUILD-SPEC-2026-08.md#L1899-L1904) · [August D91 L6193-6197](MASTER-BUILD-SPEC-2026-08.md#L6193-L6197) · [August D93 L6228-6233](MASTER-BUILD-SPEC-2026-08.md#L6228-L6233)
- [ ] [X053.4](roadmap/december-index.txt#L1147) Realign conferences · [August 57 L1888-1890](MASTER-BUILD-SPEC-2026-08.md#L1888-L1890)
- [ ] [X053.5](roadmap/december-index.txt#L1148) Edit nonconference slate · [August 57 L1888-1890](MASTER-BUILD-SPEC-2026-08.md#L1888-L1890) · [August D93 L6228-6233](MASTER-BUILD-SPEC-2026-08.md#L6228-L6233)
- [ ] [X053.6](roadmap/december-index.txt#L1149) Inspect playoff seeding · [August 57 L1888-1890](MASTER-BUILD-SPEC-2026-08.md#L1888-L1890)
- [ ] [X053.7](roadmap/december-index.txt#L1150) Manage signing periods · [August 57 L1881-1882](MASTER-BUILD-SPEC-2026-08.md#L1881-L1882)
- [ ] [X053.8](roadmap/december-index.txt#L1151) Handle players leaving early · [August 57 L1884-1884](MASTER-BUILD-SPEC-2026-08.md#L1884)

## Baseball careers and front offices

December [§23](roadmap/december-index.txt#L23)

August [62 · MLB Front Office](MASTER-BUILD-SPEC-2026-08.md#L1996) · [86 · Baseball arcade](MASTER-BUILD-SPEC-2026-08.md#L2553) · [D98 · MLB career interactive loop](MASTER-BUILD-SPEC-2026-08.md#L6300)

### D55 · Farm system

- [ ] [D55.1](roadmap/december-index.txt#L414) Assign minor league level · [August 62 L2000-2001](MASTER-BUILD-SPEC-2026-08.md#L2000-L2001) · [August D98 L6308-6311](MASTER-BUILD-SPEC-2026-08.md#L6308-L6311)
- [ ] [D55.2](roadmap/december-index.txt#L415) Track service time · [August 62 L2000-2001](MASTER-BUILD-SPEC-2026-08.md#L2000-L2001) · [August D98 L6308-6311](MASTER-BUILD-SPEC-2026-08.md#L6308-L6311)
- [ ] [D55.3](roadmap/december-index.txt#L416) Review option eligibility · [August 62 L2000-2001](MASTER-BUILD-SPEC-2026-08.md#L2000-L2001)
- [ ] [D55.4](roadmap/december-index.txt#L417) Promote a prospect · [August 62 L2000-2001](MASTER-BUILD-SPEC-2026-08.md#L2000-L2001)
- [ ] [D55.5](roadmap/december-index.txt#L418) Manage arbitration cases · [August 62 L2004-2005](MASTER-BUILD-SPEC-2026-08.md#L2004-L2005) · [August D98 L6312-6314](MASTER-BUILD-SPEC-2026-08.md#L6312-L6314)
- [ ] [D55.6](roadmap/december-index.txt#L419) Compare platoon splits

### D56 · Dugout

- [ ] [D56.1](roadmap/december-index.txt#L421) Set rotation order · [August 62 L2002-2003](MASTER-BUILD-SPEC-2026-08.md#L2002-L2003)
- [ ] [D56.2](roadmap/december-index.txt#L422) Manage bullpen rest · [August 62 L2002-2003](MASTER-BUILD-SPEC-2026-08.md#L2002-L2003)
- [ ] [D56.3](roadmap/december-index.txt#L423) Choose pinch hitter
- [ ] [D56.4](roadmap/december-index.txt#L424) Call a steal
- [ ] [D56.5](roadmap/december-index.txt#L425) Shift coverage within rules
- [ ] [D56.6](roadmap/december-index.txt#L426) Inspect pitch locations

### X054 · Pitching

Check — A warming reliever is distinct from a rested one.

- [ ] [X054.1](roadmap/december-index.txt#L1154) Choose repertoire
- [ ] [X054.2](roadmap/december-index.txt#L1155) Target quadrant · [August D98 L6302-6306](MASTER-BUILD-SPEC-2026-08.md#L6302-L6306)
- [ ] [X054.3](roadmap/december-index.txt#L1156) Call pitchout
- [ ] [X054.4](roadmap/december-index.txt#L1157) Request mound visit
- [ ] [X054.5](roadmap/december-index.txt#L1158) Warm reliever
- [ ] [X054.6](roadmap/december-index.txt#L1159) Monitor pitch count
- [ ] [X054.7](roadmap/december-index.txt#L1160) Set opener
- [ ] [X054.8](roadmap/december-index.txt#L1161) Plan intentional walk

### X055 · Batting

Check — Sacrifices and walks use the correct statistical denominators.

- [ ] [X055.1](roadmap/december-index.txt#L1164) Choose contact swing · [August D98 L6302-6306](MASTER-BUILD-SPEC-2026-08.md#L6302-L6306)
- [ ] [X055.2](roadmap/december-index.txt#L1165) Choose power swing
- [ ] [X055.3](roadmap/december-index.txt#L1166) Take pitch
- [ ] [X055.4](roadmap/december-index.txt#L1167) Bunt for hit
- [ ] [X055.5](roadmap/december-index.txt#L1168) Call sacrifice
- [ ] [X055.6](roadmap/december-index.txt#L1169) Send runner
- [ ] [X055.7](roadmap/december-index.txt#L1170) Tag up · [August D98 L6302-6306](MASTER-BUILD-SPEC-2026-08.md#L6302-L6306)
- [ ] [X055.8](roadmap/december-index.txt#L1171) Challenge close play

### X056 · Fielding

Check — A charged error and earned-run calculation share the same play.

- [ ] [X056.1](roadmap/december-index.txt#L1174) Set depth
- [ ] [X056.2](roadmap/december-index.txt#L1175) Guard lines
- [ ] [X056.3](roadmap/december-index.txt#L1176) Hold runner
- [ ] [X056.4](roadmap/december-index.txt#L1177) Select cutoff
- [ ] [X056.5](roadmap/december-index.txt#L1178) Choose throw target · [August D98 L6302-6306](MASTER-BUILD-SPEC-2026-08.md#L6302-L6306)
- [ ] [X056.6](roadmap/december-index.txt#L1179) Attempt double play
- [ ] [X056.7](roadmap/december-index.txt#L1180) Replace for defense
- [ ] [X056.8](roadmap/december-index.txt#L1181) Inspect fielding error

### X057 · Franchise

Check — A promotion cannot duplicate the same athlete at two levels.

- [ ] [X057.1](roadmap/december-index.txt#L1184) Review protected roster · [August 62 L2000-2001](MASTER-BUILD-SPEC-2026-08.md#L2000-L2001)
- [ ] [X057.2](roadmap/december-index.txt#L1185) Manage waiver claim · [August 62 L2000-2001](MASTER-BUILD-SPEC-2026-08.md#L2000-L2001)
- [ ] [X057.3](roadmap/december-index.txt#L1186) Select call-ups · [August 62 L2000-2001](MASTER-BUILD-SPEC-2026-08.md#L2000-L2001) · [August 62 L2009](MASTER-BUILD-SPEC-2026-08.md#L2009) · [August D98 L6308-6311](MASTER-BUILD-SPEC-2026-08.md#L6308-L6311)
- [ ] [X057.4](roadmap/december-index.txt#L1187) Track draft signing pool · [August 62 L2008](MASTER-BUILD-SPEC-2026-08.md#L2008) · [August D98 L6308-6311](MASTER-BUILD-SPEC-2026-08.md#L6308-L6311)
- [ ] [X057.5](roadmap/december-index.txt#L1188) Inspect service clock · [August 62 L2000-2001](MASTER-BUILD-SPEC-2026-08.md#L2000-L2001) · [August 62 L2004-2005](MASTER-BUILD-SPEC-2026-08.md#L2004-L2005)
- [ ] [X057.6](roadmap/december-index.txt#L1189) Tender contract · [August 62 L2004-2005](MASTER-BUILD-SPEC-2026-08.md#L2004-L2005) · [August D98 L6312-6314](MASTER-BUILD-SPEC-2026-08.md#L6312-L6314)
- [ ] [X057.7](roadmap/december-index.txt#L1190) Review winter meetings · [August 62 L2006-2007](MASTER-BUILD-SPEC-2026-08.md#L2006-L2007)
- [ ] [X057.8](roadmap/december-index.txt#L1191) Set postseason roster · [August 62 L2010](MASTER-BUILD-SPEC-2026-08.md#L2010)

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

August [63 · NHL Front Office](MASTER-BUILD-SPEC-2026-08.md#L2014) · [87 · Hockey arcade](MASTER-BUILD-SPEC-2026-08.md#L2565) · [D99 · NHL career interactive loop](MASTER-BUILD-SPEC-2026-08.md#L6318)

### D57 · Ice time

- [ ] [D57.1](roadmap/december-index.txt#L428) Set forward lines · [August 63 L2018-2019](MASTER-BUILD-SPEC-2026-08.md#L2018-L2019)
- [ ] [D57.2](roadmap/december-index.txt#L429) Pair defenders · [August 63 L2018-2019](MASTER-BUILD-SPEC-2026-08.md#L2018-L2019)
- [ ] [D57.3](roadmap/december-index.txt#L430) Build power-play units · [August 63 L2018-2019](MASTER-BUILD-SPEC-2026-08.md#L2018-L2019)
- [ ] [D57.4](roadmap/december-index.txt#L431) Rotate goalies · [August 63 L2020](MASTER-BUILD-SPEC-2026-08.md#L2020)
- [ ] [D57.5](roadmap/december-index.txt#L432) Manage shift duration · [August 63 L2018-2019](MASTER-BUILD-SPEC-2026-08.md#L2018-L2019) · [August D99 L6320-6325](MASTER-BUILD-SPEC-2026-08.md#L6320-L6325)
- [ ] [D57.6](roadmap/december-index.txt#L433) Review shot quality

### D58 · Personnel

- [ ] [D58.1](roadmap/december-index.txt#L435) Track waiver exposure · [August 63 L2027](MASTER-BUILD-SPEC-2026-08.md#L2027)
- [ ] [D58.2](roadmap/december-index.txt#L436) Negotiate no-trade list · [August 63 L2021](MASTER-BUILD-SPEC-2026-08.md#L2021) · [August 63 L2023](MASTER-BUILD-SPEC-2026-08.md#L2023) · [August D99 L6327-6331](MASTER-BUILD-SPEC-2026-08.md#L6327-L6331)
- [ ] [D58.3](roadmap/december-index.txt#L437) Seek clause waiver · [August 63 L2021](MASTER-BUILD-SPEC-2026-08.md#L2021) · [August 63 L2023](MASTER-BUILD-SPEC-2026-08.md#L2023)
- [ ] [D58.4](roadmap/december-index.txt#L438) Retain salary if permitted · [August 63 L2016-2017](MASTER-BUILD-SPEC-2026-08.md#L2016-L2017) · [August 63 L2023](MASTER-BUILD-SPEC-2026-08.md#L2023)
- [ ] [D58.5](roadmap/december-index.txt#L439) Develop affiliate prospects · [August 63 L2027](MASTER-BUILD-SPEC-2026-08.md#L2027) · [August D99 L6327-6331](MASTER-BUILD-SPEC-2026-08.md#L6327-L6331)
- [ ] [D58.6](roadmap/december-index.txt#L440) Inspect deadline rentals · [August 63 L2023](MASTER-BUILD-SPEC-2026-08.md#L2023)

### X059 · Hockey lines

Check — Serving players cannot appear on active units.

- [ ] [X059.1](roadmap/december-index.txt#L1204) Set even-strength unit · [August 63 L2018-2019](MASTER-BUILD-SPEC-2026-08.md#L2018-L2019)
- [ ] [X059.2](roadmap/december-index.txt#L1205) Set overtime trio · [August 63 L2025-2026](MASTER-BUILD-SPEC-2026-08.md#L2025-L2026)
- [ ] [X059.3](roadmap/december-index.txt#L1206) Choose faceoff specialist
- [ ] [X059.4](roadmap/december-index.txt#L1207) Set penalty killers · [August 63 L2018-2019](MASTER-BUILD-SPEC-2026-08.md#L2018-L2019)
- [ ] [X059.5](roadmap/december-index.txt#L1208) Assign power-play point · [August 63 L2018-2019](MASTER-BUILD-SPEC-2026-08.md#L2018-L2019)
- [ ] [X059.6](roadmap/december-index.txt#L1209) Choose extra attacker
- [ ] [X059.7](roadmap/december-index.txt#L1210) Plan shootout order · [August 63 L2025-2026](MASTER-BUILD-SPEC-2026-08.md#L2025-L2026)
- [ ] [X059.8](roadmap/december-index.txt#L1211) Match opponent lines · [August 63 L2018-2019](MASTER-BUILD-SPEC-2026-08.md#L2018-L2019)

### X060 · Hockey tactics

Check — An empty-net goal credits the correct situation.

- [ ] [X060.1](roadmap/december-index.txt#L1214) Set forecheck
- [ ] [X060.2](roadmap/december-index.txt#L1215) Choose neutral-zone trap
- [ ] [X060.3](roadmap/december-index.txt#L1216) Adjust defensive collapse
- [ ] [X060.4](roadmap/december-index.txt#L1217) Select dump or carry
- [ ] [X060.5](roadmap/december-index.txt#L1218) Choose shot blocking · [August D99 L6320-6325](MASTER-BUILD-SPEC-2026-08.md#L6320-L6325)
- [ ] [X060.6](roadmap/december-index.txt#L1219) Control line changes
- [ ] [X060.7](roadmap/december-index.txt#L1220) Pull goalie on delay
- [ ] [X060.8](roadmap/december-index.txt#L1221) Challenge where eligible

### X061 · Goalie career

Check — A shared shutout uses the correct team and goalie records.

- [ ] [X061.1](roadmap/december-index.txt#L1224) Choose butterfly tendency
- [ ] [X061.2](roadmap/december-index.txt#L1225) Manage rebound direction · [August D99 L6320-6325](MASTER-BUILD-SPEC-2026-08.md#L6320-L6325)
- [ ] [X061.3](roadmap/december-index.txt#L1226) Play puck
- [ ] [X061.4](roadmap/december-index.txt#L1227) Freeze puck · [August D99 L6320-6325](MASTER-BUILD-SPEC-2026-08.md#L6320-L6325)
- [ ] [X061.5](roadmap/december-index.txt#L1228) Review screened shots
- [ ] [X061.6](roadmap/december-index.txt#L1229) Compare save zones
- [ ] [X061.7](roadmap/december-index.txt#L1230) Choose rest on back-to-back · [August 63 L2020](MASTER-BUILD-SPEC-2026-08.md#L2020)
- [ ] [X061.8](roadmap/december-index.txt#L1231) Track shutout · [August 63 L2020](MASTER-BUILD-SPEC-2026-08.md#L2020)

### X062 · Hockey management

Check — An expired right cannot be traded.

- [ ] [X062.1](roadmap/december-index.txt#L1234) Negotiate entry deal · [August 63 L2021](MASTER-BUILD-SPEC-2026-08.md#L2021) · [August D99 L6327-6331](MASTER-BUILD-SPEC-2026-08.md#L6327-L6331)
- [ ] [X062.2](roadmap/december-index.txt#L1235) Review qualifying offer · [August 63 L2021](MASTER-BUILD-SPEC-2026-08.md#L2021) · [August 63 L2024](MASTER-BUILD-SPEC-2026-08.md#L2024)
- [ ] [X062.3](roadmap/december-index.txt#L1236) Track arbitration · [August 63 L2021](MASTER-BUILD-SPEC-2026-08.md#L2021)
- [ ] [X062.4](roadmap/december-index.txt#L1237) Invite camp walk-on · [August 63 L2024](MASTER-BUILD-SPEC-2026-08.md#L2024)
- [ ] [X062.5](roadmap/december-index.txt#L1238) Set affiliate role · [August 63 L2027](MASTER-BUILD-SPEC-2026-08.md#L2027)
- [ ] [X062.6](roadmap/december-index.txt#L1239) Protect expansion list · [August 63 L2022](MASTER-BUILD-SPEC-2026-08.md#L2022)
- [ ] [X062.7](roadmap/december-index.txt#L1240) Check retained obligations · [August 63 L2016-2017](MASTER-BUILD-SPEC-2026-08.md#L2016-L2017) · [August 63 L2023](MASTER-BUILD-SPEC-2026-08.md#L2023)
- [ ] [X062.8](roadmap/december-index.txt#L1241) Track unsigned draft rights · [August 63 L2022](MASTER-BUILD-SPEC-2026-08.md#L2022) · [August D99 L6327-6331](MASTER-BUILD-SPEC-2026-08.md#L6327-L6331)

## Australian football and rugby

December [§4](roadmap/december-index.txt#L4) · [§13](roadmap/december-index.txt#L13)

August [59 · Front office engine, universal](MASTER-BUILD-SPEC-2026-08.md#L1936) · [D161 · Fifth milestone: expansion](MASTER-BUILD-SPEC-2026-08.md#L7249)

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

December [§4](roadmap/december-index.txt#L4) · [§10](roadmap/december-index.txt#L10)

August [59 · Front office engine, universal](MASTER-BUILD-SPEC-2026-08.md#L1936) · [D161 · Fifth milestone: expansion](MASTER-BUILD-SPEC-2026-08.md#L7249)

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

December [§4](roadmap/december-index.txt#L4) · [§10](roadmap/december-index.txt#L10)

August [59 · Front office engine, universal](MASTER-BUILD-SPEC-2026-08.md#L1936) · [D161 · Fifth milestone: expansion](MASTER-BUILD-SPEC-2026-08.md#L7249)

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

December [§4](roadmap/december-index.txt#L4) · [§10](roadmap/december-index.txt#L10)

August [59 · Front office engine, universal](MASTER-BUILD-SPEC-2026-08.md#L1936) · [D161 · Fifth milestone: expansion](MASTER-BUILD-SPEC-2026-08.md#L7249)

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

December [§17](roadmap/december-index.txt#L17) · [§25](roadmap/december-index.txt#L25)

August [51 · Player life](MASTER-BUILD-SPEC-2026-08.md#L1752) · [53 · Media / headlines](MASTER-BUILD-SPEC-2026-08.md#L1792) · [54 · Player relationships](MASTER-BUILD-SPEC-2026-08.md#L1817) · [55 · Rivalry system](MASTER-BUILD-SPEC-2026-08.md#L1845) · [150 · New game idea: Sports Media](MASTER-BUILD-SPEC-2026-08.md#L3682) · [151 · New game idea: Career Rescue](MASTER-BUILD-SPEC-2026-08.md#L3689) · [174 · The Sports Life Loop](MASTER-BUILD-SPEC-2026-08.md#L4139) · [D85 · Soccer Career life events](MASTER-BUILD-SPEC-2026-08.md#L6104) · [D86 · Life choice safety](MASTER-BUILD-SPEC-2026-08.md#L6126) · [D87 · Career fame](MASTER-BUILD-SPEC-2026-08.md#L6134) · [D88 · Career social media](MASTER-BUILD-SPEC-2026-08.md#L6147) · [D89 · Career brand](MASTER-BUILD-SPEC-2026-08.md#L6160)

### D65 · Weekly plans

- [ ] [D65.1](roadmap/december-index.txt#L484) Visit family · [August 51 L1754-1755](MASTER-BUILD-SPEC-2026-08.md#L1754-L1755) · [August D85 L6106-6108](MASTER-BUILD-SPEC-2026-08.md#L6106-L6108)
- [ ] [D65.2](roadmap/december-index.txt#L485) Make time for a teammate
- [ ] [D65.3](roadmap/december-index.txt#L486) Study for qualifications · [August 51 L1762-1762](MASTER-BUILD-SPEC-2026-08.md#L1762)
- [ ] [D65.4](roadmap/december-index.txt#L487) Attend sponsor shoot · [August 51 L1765-1766](MASTER-BUILD-SPEC-2026-08.md#L1765-L1766) · [August 52 L1777-1779](MASTER-BUILD-SPEC-2026-08.md#L1777-L1779) · [August D89 L6162-6163](MASTER-BUILD-SPEC-2026-08.md#L6162-L6163)
- [ ] [D65.5](roadmap/december-index.txt#L488) Rest at home · [August 51 L1767-1769](MASTER-BUILD-SPEC-2026-08.md#L1767-L1769)
- [ ] [D65.6](roadmap/december-index.txt#L489) Decline an invitation · [August 51 L1767-1769](MASTER-BUILD-SPEC-2026-08.md#L1767-L1769)

### D66 · Relationships

- [ ] [D66.1](roadmap/december-index.txt#L491) Remember a promise · [August 51 L1756-1757](MASTER-BUILD-SPEC-2026-08.md#L1756-L1757) · [August D37 L5337-5338](MASTER-BUILD-SPEC-2026-08.md#L5337-L5338)
- [ ] [D66.2](roadmap/december-index.txt#L492) Resolve teammate dispute · [August 54 L1819-1822](MASTER-BUILD-SPEC-2026-08.md#L1819-L1822) · [August 54 L1839-1841](MASTER-BUILD-SPEC-2026-08.md#L1839-L1841)
- [ ] [D66.3](roadmap/december-index.txt#L493) Mentor a rookie · [August 54 L1819-1822](MASTER-BUILD-SPEC-2026-08.md#L1819-L1822)
- [ ] [D66.4](roadmap/december-index.txt#L494) Reconcile with former coach · [August 54 L1819-1822](MASTER-BUILD-SPEC-2026-08.md#L1819-L1822) · [August D85 L6113-6114](MASTER-BUILD-SPEC-2026-08.md#L6113-L6114)
- [ ] [D66.5](roadmap/december-index.txt#L495) Discuss relocation · [August 51 L1756-1757](MASTER-BUILD-SPEC-2026-08.md#L1756-L1757) · [August 54 L1839-1841](MASTER-BUILD-SPEC-2026-08.md#L1839-L1841) · [Partial](../src/test/phoneLanguage.test.tsx) — A professional with a partner can discuss changing clubs, affecting the relationship, morale and agent opportunities. Check longer-term commitments and shared household changes after signing.
- [ ] [D66.6](roadmap/december-index.txt#L496) Maintain friendships after trade · [August 51 L1756-1757](MASTER-BUILD-SPEC-2026-08.md#L1756-L1757) · [August B L4356-4363](MASTER-BUILD-SPEC-2026-08.md#L4356-L4363) · [August D85 L6106-6108](MASTER-BUILD-SPEC-2026-08.md#L6106-L6108)

### D67 · Reputation

- [ ] [D67.1](roadmap/december-index.txt#L498) Answer a difficult question · [August 54 L1823-1825](MASTER-BUILD-SPEC-2026-08.md#L1823-L1825) · [August 148 L3661-3664](MASTER-BUILD-SPEC-2026-08.md#L3661-L3664) · [August B L4356-4363](MASTER-BUILD-SPEC-2026-08.md#L4356-L4363) · [August D85 L6109-6110](MASTER-BUILD-SPEC-2026-08.md#L6109-L6110) · [August D96 L6267-6269](MASTER-BUILD-SPEC-2026-08.md#L6267-L6269)
- [ ] [D67.2](roadmap/december-index.txt#L499) Challenge a false rumor · [August 51 L1763-1764](MASTER-BUILD-SPEC-2026-08.md#L1763-L1764) · [August 53 L1796-1796](MASTER-BUILD-SPEC-2026-08.md#L1796) · [August 53 L1803-1803](MASTER-BUILD-SPEC-2026-08.md#L1803) · [August D85 L6111-6112](MASTER-BUILD-SPEC-2026-08.md#L6111-L6112) · [August D87 L6140-6143](MASTER-BUILD-SPEC-2026-08.md#L6140-L6143)
- [ ] [D67.3](roadmap/december-index.txt#L500) Credit a teammate
- [ ] [D67.4](roadmap/december-index.txt#L501) Accept a local partnership · [August 52 L1782-1782](MASTER-BUILD-SPEC-2026-08.md#L1782) · [August B L4356-4363](MASTER-BUILD-SPEC-2026-08.md#L4356-L4363) · [August D85 L6109-6110](MASTER-BUILD-SPEC-2026-08.md#L6109-L6110) · [August D96 L6267-6269](MASTER-BUILD-SPEC-2026-08.md#L6267-L6269)
- [ ] [D67.5](roadmap/december-index.txt#L502) Organize community event
- [ ] [D67.6](roadmap/december-index.txt#L503) Review stakeholder reactions · [August 52 L1784-1786](MASTER-BUILD-SPEC-2026-08.md#L1784-L1786) · [August 53 L1797-1799](MASTER-BUILD-SPEC-2026-08.md#L1797-L1799) · [August 54 L1823-1825](MASTER-BUILD-SPEC-2026-08.md#L1823-L1825) · [August 55 L1852-1856](MASTER-BUILD-SPEC-2026-08.md#L1852-L1856) · [August 148 L3661-3664](MASTER-BUILD-SPEC-2026-08.md#L3661-L3664) · [August D32 L5243-5248](MASTER-BUILD-SPEC-2026-08.md#L5243-L5248) · [August D85 L6109-6110](MASTER-BUILD-SPEC-2026-08.md#L6109-L6110) · [August D85 L6113-6114](MASTER-BUILD-SPEC-2026-08.md#L6113-L6114) · [August D87 L6140-6143](MASTER-BUILD-SPEC-2026-08.md#L6140-L6143) · [August D88 L6149-6154](MASTER-BUILD-SPEC-2026-08.md#L6149-L6154) · [August P L7633-7638](MASTER-BUILD-SPEC-2026-08.md#L7633-L7638)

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
- [ ] [X093.2](roadmap/december-index.txt#L1545) Plan a visit · [August 51 L1754-1755](MASTER-BUILD-SPEC-2026-08.md#L1754-L1755)
- [ ] [X093.3](roadmap/december-index.txt#L1546) Send congratulations
- [ ] [X093.4](roadmap/december-index.txt#L1547) Offer help
- [ ] [X093.5](roadmap/december-index.txt#L1548) Decline a request · [August 54 L1835-1838](MASTER-BUILD-SPEC-2026-08.md#L1835-L1838)
- [ ] [X093.6](roadmap/december-index.txt#L1549) Discuss a move · [August 51 L1756-1757](MASTER-BUILD-SPEC-2026-08.md#L1756-L1757) · [August 54 L1835-1838](MASTER-BUILD-SPEC-2026-08.md#L1835-L1838) · [Partial](../src/test/phoneLanguage.test.tsx) — A professional with a partner can discuss changing clubs, affecting the relationship, morale and agent opportunities. Check longer-term commitments and shared household changes after signing.
- [ ] [X093.7](roadmap/december-index.txt#L1550) Repair a missed commitment · [August 51 L1756-1757](MASTER-BUILD-SPEC-2026-08.md#L1756-L1757)
- [ ] [X093.8](roadmap/december-index.txt#L1551) See shared memories · [August D85 L6106-6108](MASTER-BUILD-SPEC-2026-08.md#L6106-L6108)

### X094 · Household

Check — Private family stories use fictional characters with age-appropriate settings.

- [ ] [X094.1](roadmap/december-index.txt#L1554) Choose shared housing · [August 51 L1758-1758](MASTER-BUILD-SPEC-2026-08.md#L1758)
- [ ] [X094.2](roadmap/december-index.txt#L1555) Discuss partnership goals
- [ ] [X094.3](roadmap/december-index.txt#L1556) Plan family time · [August 51 L1754-1755](MASTER-BUILD-SPEC-2026-08.md#L1754-L1755)
- [ ] [X094.4](roadmap/december-index.txt#L1557) Arrange childcare
- [ ] [X094.5](roadmap/december-index.txt#L1558) Relocate household
- [ ] [X094.6](roadmap/december-index.txt#L1559) Maintain long-distance ties · [August 51 L1756-1757](MASTER-BUILD-SPEC-2026-08.md#L1756-L1757)
- [ ] [X094.7](roadmap/december-index.txt#L1560) Choose heirloom
- [ ] [X094.8](roadmap/december-index.txt#L1561) Review family tree

### X095 · Education and jobs

Check — A new job updates the calendar before the next advance.

- [ ] [X095.1](roadmap/december-index.txt#L1564) Apply for internship
- [ ] [X095.2](roadmap/december-index.txt#L1565) Prepare for interview
- [ ] [X095.3](roadmap/december-index.txt#L1566) Negotiate schedule
- [ ] [X095.4](roadmap/december-index.txt#L1567) Request raise
- [ ] [X095.5](roadmap/december-index.txt#L1568) Pursue certification · [August 51 L1762-1762](MASTER-BUILD-SPEC-2026-08.md#L1762)
- [ ] [X095.6](roadmap/december-index.txt#L1569) Switch industry
- [ ] [X095.7](roadmap/december-index.txt#L1570) Train an assistant
- [ ] [X095.8](roadmap/december-index.txt#L1571) Review pension in game

### X099 · Personal phone

Check — One reply closes all duplicate prompts for that thread.

- [ ] [X099.1](roadmap/december-index.txt#L1604) Read group chat
- [ ] [X099.2](roadmap/december-index.txt#L1605) Call agent
- [ ] [X099.3](roadmap/december-index.txt#L1606) Reply later · [Partial](../src/test/phoneLanguage.test.tsx) — In Soccer Career, leave a message unanswered, reopen the saved conversation and continue in English or Brazilian Portuguese. The player can return to a pending choice. A scheduled reminder and other sports remain open.
- [ ] [X099.4](roadmap/december-index.txt#L1607) Save contact
- [ ] [X099.5](roadmap/december-index.txt#L1608) Set quiet hours · [August D56 L5660-5666](MASTER-BUILD-SPEC-2026-08.md#L5660-L5666)
- [ ] [X099.6](roadmap/december-index.txt#L1609) Review calendar invite
- [ ] [X099.7](roadmap/december-index.txt#L1610) Mute public reactions · [August D88 L6149-6154](MASTER-BUILD-SPEC-2026-08.md#L6149-L6154)
- [ ] [X099.8](roadmap/december-index.txt#L1611) Open linked contract

### X100 · Public profile

Check — News distinguishes verified outcomes from fictional speculation.

- [ ] [X100.1](roadmap/december-index.txt#L1614) Set public bio · [August 51 L1763-1764](MASTER-BUILD-SPEC-2026-08.md#L1763-L1764) · [August 52 L1780-1780](MASTER-BUILD-SPEC-2026-08.md#L1780)
- [ ] [X100.2](roadmap/december-index.txt#L1615) Choose interview posture · [August 54 L1823-1825](MASTER-BUILD-SPEC-2026-08.md#L1823-L1825)
- [ ] [X100.3](roadmap/december-index.txt#L1616) Approve sponsor content · [August 51 L1765-1766](MASTER-BUILD-SPEC-2026-08.md#L1765-L1766) · [August 52 L1780-1780](MASTER-BUILD-SPEC-2026-08.md#L1780) · [August 52 L1781-1781](MASTER-BUILD-SPEC-2026-08.md#L1781) · [August D87 L6136-6139](MASTER-BUILD-SPEC-2026-08.md#L6136-L6139) · [August D89 L6162-6163](MASTER-BUILD-SPEC-2026-08.md#L6162-L6163) · [August D89 L6166-6166](MASTER-BUILD-SPEC-2026-08.md#L6166)
- [ ] [X100.4](roadmap/december-index.txt#L1617) Attend fan signing · [August 54 L1823-1825](MASTER-BUILD-SPEC-2026-08.md#L1823-L1825)
- [ ] [X100.5](roadmap/december-index.txt#L1618) Run charity event
- [ ] [X100.6](roadmap/december-index.txt#L1619) Decline rivalry bait · [August 55 L1847-1850](MASTER-BUILD-SPEC-2026-08.md#L1847-L1850) · [August 55 L1852-1856](MASTER-BUILD-SPEC-2026-08.md#L1852-L1856) · [August 55 L1857-1858](MASTER-BUILD-SPEC-2026-08.md#L1857-L1858)
- [ ] [X100.7](roadmap/december-index.txt#L1620) Respond to criticism · [August 51 L1763-1764](MASTER-BUILD-SPEC-2026-08.md#L1763-L1764) · [August 52 L1784-1786](MASTER-BUILD-SPEC-2026-08.md#L1784-L1786) · [August D88 L6149-6154](MASTER-BUILD-SPEC-2026-08.md#L6149-L6154)
- [ ] [X100.8](roadmap/december-index.txt#L1621) View regional following · [August 51 L1763-1764](MASTER-BUILD-SPEC-2026-08.md#L1763-L1764) · [August 52 L1784-1786](MASTER-BUILD-SPEC-2026-08.md#L1784-L1786) · [August D87 L6136-6139](MASTER-BUILD-SPEC-2026-08.md#L6136-L6139) · [August D89 L6166-6166](MASTER-BUILD-SPEC-2026-08.md#L6166)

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

December [§17](roadmap/december-index.txt#L17) · [§25](roadmap/december-index.txt#L25)

August [52 · Sponsorships / brand](MASTER-BUILD-SPEC-2026-08.md#L1775) · [80 · Stadium Tycoon / Sports Empire](MASTER-BUILD-SPEC-2026-08.md#L2413) · [81 · Sports Empire idle loop](MASTER-BUILD-SPEC-2026-08.md#L2443) · [D116 · Sports Empire architecture](MASTER-BUILD-SPEC-2026-08.md#L6593) · [D117 · Sports Empire economy](MASTER-BUILD-SPEC-2026-08.md#L6612)

### D68 · Personal finances

- [ ] [D68.1](roadmap/december-index.txt#L505) Inspect take-home game income · [August 3 L141-145](MASTER-BUILD-SPEC-2026-08.md#L141-L145) · [August 51 L1765-1766](MASTER-BUILD-SPEC-2026-08.md#L1765-L1766) · [August D85 L6116](MASTER-BUILD-SPEC-2026-08.md#L6116)
- [ ] [D68.2](roadmap/december-index.txt#L506) Compare housing costs · [August 51 L1758-1758](MASTER-BUILD-SPEC-2026-08.md#L1758)
- [ ] [D68.3](roadmap/december-index.txt#L507) Lease training space
- [ ] [D68.4](roadmap/december-index.txt#L508) Budget for travel · [August 51 L1759-1760](MASTER-BUILD-SPEC-2026-08.md#L1759-L1760)
- [ ] [D68.5](roadmap/december-index.txt#L509) Fund a scholarship
- [ ] [D68.6](roadmap/december-index.txt#L510) Set a retirement reserve · [August D85 L6116](MASTER-BUILD-SPEC-2026-08.md#L6116)

### D69 · City activities

- [ ] [D69.1](roadmap/december-index.txt#L512) Visit gym
- [ ] [D69.2](roadmap/december-index.txt#L513) Play pickup at local court
- [ ] [D69.3](roadmap/december-index.txt#L514) Meet an agent at café
- [ ] [D69.4](roadmap/december-index.txt#L515) Attend alumni night
- [ ] [D69.5](roadmap/december-index.txt#L516) Host youth clinic
- [ ] [D69.6](roadmap/december-index.txt#L517) Unlock a neighborhood event

### D70 · Businesses

- [ ] [D70.1](roadmap/december-index.txt#L519) Scout locations
- [ ] [D70.2](roadmap/december-index.txt#L520) Start training academy
- [ ] [D70.3](roadmap/december-index.txt#L521) Hire operator
- [ ] [D70.4](roadmap/december-index.txt#L522) Set program fees
- [ ] [D70.5](roadmap/december-index.txt#L523) Respond to weak demand
- [ ] [D70.6](roadmap/december-index.txt#L524) Sell or hand over operations

### D71 · After sport

- [ ] [D71.1](roadmap/december-index.txt#L526) Earn coaching credentials
- [ ] [D71.2](roadmap/december-index.txt#L527) Become analyst
- [ ] [D71.3](roadmap/december-index.txt#L528) Represent prospects
- [ ] [D71.4](roadmap/december-index.txt#L529) Run a club
- [ ] [D71.5](roadmap/december-index.txt#L530) Pursue unrelated career
- [ ] [D71.6](roadmap/december-index.txt#L531) Continue with a fictional successor

### X096 · Home

Check — A move preserves earned objects and records running costs.

- [ ] [X096.1](roadmap/december-index.txt#L1574) Compare neighborhoods
- [ ] [X096.2](roadmap/december-index.txt#L1575) Rent apartment · [August 51 L1758-1758](MASTER-BUILD-SPEC-2026-08.md#L1758)
- [ ] [X096.3](roadmap/december-index.txt#L1576) Buy fictional property · [August 51 L1758-1758](MASTER-BUILD-SPEC-2026-08.md#L1758)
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
- [ ] [X097.4](roadmap/december-index.txt#L1587) Set preferred vehicle · [August 51 L1759-1760](MASTER-BUILD-SPEC-2026-08.md#L1759-L1760)
- [ ] [X097.5](roadmap/december-index.txt#L1588) Pick garage slot
- [ ] [X097.6](roadmap/december-index.txt#L1589) Compare upkeep
- [ ] [X097.7](roadmap/december-index.txt#L1590) Trade in
- [ ] [X097.8](roadmap/december-index.txt#L1591) Retrieve stored vehicle

### X098 · City map

Check — List view and map expose identical actions.

- [ ] [X098.1](roadmap/december-index.txt#L1594) Filter open venues
- [ ] [X098.2](roadmap/december-index.txt#L1595) Pin activity
- [ ] [X098.3](roadmap/december-index.txt#L1596) Preview travel time · [August 51 L1759-1760](MASTER-BUILD-SPEC-2026-08.md#L1759-L1760)
- [ ] [X098.4](roadmap/december-index.txt#L1597) Choose fast travel · [August 51 L1759-1760](MASTER-BUILD-SPEC-2026-08.md#L1759-L1760)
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

- [ ] [X102.1](roadmap/december-index.txt#L1634) Address staff vacancy · [August D135 L6904-6908](MASTER-BUILD-SPEC-2026-08.md#L6904-L6908)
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

December [§2](roadmap/december-index.txt#L2) · [§10](roadmap/december-index.txt#L10)

August [17 · Global game contract](MASTER-BUILD-SPEC-2026-08.md#L760) · [106 · Sport-specific difficulty](MASTER-BUILD-SPEC-2026-08.md#L2979) · [D151 · Difficulty rule](MASTER-BUILD-SPEC-2026-08.md#L7132)

### D72 · Perfect Season

- [ ] [D72.1](roadmap/december-index.txt#L533) Choose era pool / [X105.1](roadmap/december-index.txt#L1664) Choose historic roster year · [August 68 L2154-2157](MASTER-BUILD-SPEC-2026-08.md#L2154-L2157) · [August 69 L2163-2171](MASTER-BUILD-SPEC-2026-08.md#L2163-L2171) · [August 73 L2258-2262](MASTER-BUILD-SPEC-2026-08.md#L2258-L2262)
- [ ] [D72.2](roadmap/december-index.txt#L534) Lock formation
- [ ] [D72.3](roadmap/december-index.txt#L535) Roll a team
- [ ] [D72.4](roadmap/december-index.txt#L536) Spend a scarce reroll
- [ ] [D72.5](roadmap/december-index.txt#L537) Bank a wildcard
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

December [§2](roadmap/december-index.txt#L2) · [§28](roadmap/december-index.txt#L28)

August [71 · Sports Bingo](MASTER-BUILD-SPEC-2026-08.md#L2208) · [99 · Sports Bingo + Draft + Cards shared data](MASTER-BUILD-SPEC-2026-08.md#L2818) · [112 · Clue Auction / Alphabet Sprint / Bingo](MASTER-BUILD-SPEC-2026-08.md#L3061) · [D105 · Sports Bingo server logic](MASTER-BUILD-SPEC-2026-08.md#L6424)

### D73 · Bingo

- [ ] [D73.1](roadmap/december-index.txt#L540) Inspect criterion definition / [X106.1](roadmap/december-index.txt#L1674) Inspect row definition / [X106.2](roadmap/december-index.txt#L1675) Inspect column definition · [August 18 L802-807](MASTER-BUILD-SPEC-2026-08.md#L802-L807) · [August 71 L2210-2218](MASTER-BUILD-SPEC-2026-08.md#L2210-L2218) · [August 112 L3063-3067](MASTER-BUILD-SPEC-2026-08.md#L3063-L3067) · [August E3 L7320-7324](MASTER-BUILD-SPEC-2026-08.md#L7320-L7324) · [August P L7644-7648](MASTER-BUILD-SPEC-2026-08.md#L7644-L7648)
- [ ] [D73.2](roadmap/december-index.txt#L541) Search aliases / [X106.3](roadmap/december-index.txt#L1676) Show alternate names · [August 6 L280-284](MASTER-BUILD-SPEC-2026-08.md#L280-L284)
- [ ] [D73.3](roadmap/december-index.txt#L542) Preview eligibility · [August 6 L265-274](MASTER-BUILD-SPEC-2026-08.md#L265-L274) · [August 6 L280-284](MASTER-BUILD-SPEC-2026-08.md#L280-L284) · [August 71 L2210-2218](MASTER-BUILD-SPEC-2026-08.md#L2210-L2218) · [August 71 L2220-2221](MASTER-BUILD-SPEC-2026-08.md#L2220-L2221) · [August B L4376-4385](MASTER-BUILD-SPEC-2026-08.md#L4376-L4385) · [August D14 L4847-4851](MASTER-BUILD-SPEC-2026-08.md#L4847-L4851) · [August D14 L4852-4854](MASTER-BUILD-SPEC-2026-08.md#L4852-L4854) · [August D72 L5922-5923](MASTER-BUILD-SPEC-2026-08.md#L5922-L5923) · [August D73 L5929-5937](MASTER-BUILD-SPEC-2026-08.md#L5929-L5937) · [August E2 L7314-7317](MASTER-BUILD-SPEC-2026-08.md#L7314-L7317)
- [ ] [D73.4](roadmap/december-index.txt#L543) Challenge disputed cell
- [ ] [D73.5](roadmap/december-index.txt#L544) Reveal supporting season · [Partial](../src/test/playerBingoClubRotation.test.ts) — Football placements can show the latest matching club season and its recorded totals. Check unknown years and dismissals credited outside club records separately. Dated evidence for other criteria remains open.
- [ ] [D73.6](roadmap/december-index.txt#L545) Retry with same board · [August D105 L6426-6431](MASTER-BUILD-SPEC-2026-08.md#L6426-L6431) · [Partial](../src/test/retroBingoPage.test.tsx) — Replay the same 2005–06 deal for practice without another score credit. Check other boards and server-issued challenges separately.

### X106 · Bingo detail

Check — A pending dispute cannot erase a completed board.

- [ ] [X106.4](roadmap/december-index.txt#L1677) Check edition cutoff · [August 71 L2210-2218](MASTER-BUILD-SPEC-2026-08.md#L2210-L2218) · [Partial](../src/test/retroBingo.test.ts) — The first retro edition uses one archived 2005–06 squad per player. Match log lists earlier placements, skips and misses with matching clues. Review other editions and shared games separately.
- [ ] [X106.5](roadmap/december-index.txt#L1678) Flag ambiguous year
- [ ] [X106.6](roadmap/december-index.txt#L1679) See used answers · [August 71 L2220-2221](MASTER-BUILD-SPEC-2026-08.md#L2220-L2221) · [Partial](../src/test/retroBingo.test.ts) — The first retro edition uses one archived 2005–06 squad per player. Match log lists earlier placements, skips and misses with matching clues. Review other editions and shared games separately.
- [ ] [X106.7](roadmap/december-index.txt#L1680) Choose diagonal rules
- [ ] [X106.8](roadmap/december-index.txt#L1681) Review disputed evidence

Shared decisions · X106.1 → D73.1 · X106.2 → D73.1 · X106.3 → D73.2

## Quick games, grids, rankings and trivia

December [§2](roadmap/december-index.txt#L2) · [§28](roadmap/december-index.txt#L28)

August [68 · NBA Stat Line](MASTER-BUILD-SPEC-2026-08.md#L2123) · [72 · Search and Discard](MASTER-BUILD-SPEC-2026-08.md#L2236) · [74 · Rarity](MASTER-BUILD-SPEC-2026-08.md#L2274) · [77 · Banker offer / player deal games](MASTER-BUILD-SPEC-2026-08.md#L2335) · [107 · Quality control for puzzles](MASTER-BUILD-SPEC-2026-08.md#L2994) · [108 · Who Am I / Rodri-type data bugs](MASTER-BUILD-SPEC-2026-08.md#L3011) · [109 · Footle / Career Quiz / Higher-Lower / Connections pools](MASTER-BUILD-SPEC-2026-08.md#L3025) · [110 · Career Ladder](MASTER-BUILD-SPEC-2026-08.md#L3039) · [111 · Missing XI](MASTER-BUILD-SPEC-2026-08.md#L3049) · [112 · Clue Auction / Alphabet Sprint / Bingo](MASTER-BUILD-SPEC-2026-08.md#L3061) · [114 · World Cup / event-specific games](MASTER-BUILD-SPEC-2026-08.md#L3099) · [139 · Mixed sports modes](MASTER-BUILD-SPEC-2026-08.md#L3554) · [F · NBA Stat Line detailed spec](MASTER-BUILD-SPEC-2026-08.md#L7332)

### D74 · Timed trivia

- [ ] [D74.1](roadmap/december-index.txt#L547) Select league mix
- [ ] [D74.2](roadmap/december-index.txt#L548) Start on first input
- [ ] [D74.3](roadmap/december-index.txt#L549) Accept alternate spellings · [August 112 L3072-3074](MASTER-BUILD-SPEC-2026-08.md#L3072-L3074)
- [ ] [D74.4](roadmap/december-index.txt#L550) Chain rare answers
- [ ] [D74.5](roadmap/december-index.txt#L551) Review missed answers · [Partial](../src/test/gridAnswerReview.test.tsx) — Timed Classic Soccer Grid retains the last failed attempt until another selection, settings change or overtime. Network and malformed decisions keep a free retry. Keep broader timed game history open.
- [ ] [D74.6](roadmap/december-index.txt#L552) Race a personal best

### D75 · Blind ranking

- [ ] [D75.1](roadmap/december-index.txt#L554) Select category
- [ ] [D75.2](roadmap/december-index.txt#L555) Lock a slot before reveal
- [ ] [D75.3](roadmap/december-index.txt#L556) Use one optional swap
- [ ] [D75.4](roadmap/december-index.txt#L557) Compare final order
- [ ] [D75.5](roadmap/december-index.txt#L558) Review ranking metric
- [ ] [D75.6](roadmap/december-index.txt#L559) Share spoiler-free result · [August 1 L64-65](MASTER-BUILD-SPEC-2026-08.md#L64-L65) · [August 102 L2881-2888](MASTER-BUILD-SPEC-2026-08.md#L2881-L2888) · [August 174 L4149-4157](MASTER-BUILD-SPEC-2026-08.md#L4149-L4157) · [August B L4326-4329](MASTER-BUILD-SPEC-2026-08.md#L4326-L4329) · [August D121 L6676-6681](MASTER-BUILD-SPEC-2026-08.md#L6676-L6681) · [August I L7444-7447](MASTER-BUILD-SPEC-2026-08.md#L7444-L7447)

### X107 · Timed games

Check — Background tab handling is disclosed before a ranked run.

- [ ] [X107.1](roadmap/december-index.txt#L1684) Choose keyboard layout
- [ ] [X107.2](roadmap/december-index.txt#L1685) Test spelling rules · [August 112 L3063-3067](MASTER-BUILD-SPEC-2026-08.md#L3063-L3067) · [August 112 L3072-3074](MASTER-BUILD-SPEC-2026-08.md#L3072-L3074)
- [ ] [X107.3](roadmap/december-index.txt#L1686) Toggle hints · [August 20 L868-876](MASTER-BUILD-SPEC-2026-08.md#L868-L876)
- [ ] [X107.4](roadmap/december-index.txt#L1687) Skip current prompt
- [ ] [X107.5](roadmap/december-index.txt#L1688) Return to missed prompt
- [ ] [X107.6](roadmap/december-index.txt#L1689) Accept multiword answers · [August 112 L3072-3074](MASTER-BUILD-SPEC-2026-08.md#L3072-L3074)
- [ ] [X107.7](roadmap/december-index.txt#L1690) Show time earned
- [ ] [X107.8](roadmap/december-index.txt#L1691) Inspect rarity sample · [August 1 L58-62](MASTER-BUILD-SPEC-2026-08.md#L58-L62) · [August 3 L150-154](MASTER-BUILD-SPEC-2026-08.md#L150-L154) · [August 74 L2276-2277](MASTER-BUILD-SPEC-2026-08.md#L2276-L2277) · [August 74 L2279-2284](MASTER-BUILD-SPEC-2026-08.md#L2279-L2284) · [August E2 L7314-7317](MASTER-BUILD-SPEC-2026-08.md#L7314-L7317)

### X108 · Guessing games

Check — Multiple valid answers are accepted under the displayed definition.

- [ ] [X108.1](roadmap/december-index.txt#L1694) Reveal silhouette clue · [August 1 L58-62](MASTER-BUILD-SPEC-2026-08.md#L58-L62)
- [ ] [X108.2](roadmap/december-index.txt#L1695) Reveal career path · [August 1 L52-57](MASTER-BUILD-SPEC-2026-08.md#L52-L57) · [August E2 L7309-7313](MASTER-BUILD-SPEC-2026-08.md#L7309-L7313)
- [ ] [X108.3](roadmap/december-index.txt#L1696) Choose next clue
- [ ] [X108.4](roadmap/december-index.txt#L1697) Show direction arrows
- [ ] [X108.5](roadmap/december-index.txt#L1698) Compare age at cutoff · [August 108 L3013-3015](MASTER-BUILD-SPEC-2026-08.md#L3013-L3015)
- [ ] [X108.6](roadmap/december-index.txt#L1699) Track guesses left · [August E2 L7305-7308](MASTER-BUILD-SPEC-2026-08.md#L7305-L7308)
- [ ] [X108.7](roadmap/december-index.txt#L1700) Hide friend spoilers
- [ ] [X108.8](roadmap/december-index.txt#L1701) View valid alternatives · [August 106 L2986-2990](MASTER-BUILD-SPEC-2026-08.md#L2986-L2990) · [August 107 L2996-3000](MASTER-BUILD-SPEC-2026-08.md#L2996-L3000)

### X109 · Grid and connections

Check — Shuffle leaves solution IDs unchanged.

- [ ] [X109.1](roadmap/december-index.txt#L1704) Shuffle tiles
- [ ] [X109.2](roadmap/december-index.txt#L1705) Deselect group
- [ ] [X109.3](roadmap/december-index.txt#L1706) Clear selection
- [ ] [X109.4](roadmap/december-index.txt#L1707) Show near miss · [August 1 L52-57](MASTER-BUILD-SPEC-2026-08.md#L52-L57) · [August E2 L7305-7308](MASTER-BUILD-SPEC-2026-08.md#L7305-L7308) · [Partial](../src/test/hockeyGridReview.test.tsx) — Hockey Grid distinguishes missing row, column, neither and split namesake matches. Classic Soccer Grid recognizes a specific failed clue only from a matching record response. Check remaining grid and connections games.
- [ ] [X109.5](roadmap/december-index.txt#L1708) Inspect remaining lives
- [ ] [X109.6](roadmap/december-index.txt#L1709) Open category reasoning · [Partial](../src/test/gridAnswerReview.test.tsx) — Classic Soccer Grid and Hockey Grid explain the last ruling, both clues and the impact on guesses. Further work includes source evidence and category reasoning in Connections.
- [ ] [X109.7](roadmap/december-index.txt#L1710) Replay alternate puzzle · [August 109 L3032-3035](MASTER-BUILD-SPEC-2026-08.md#L3032-L3035)
- [ ] [X109.8](roadmap/december-index.txt#L1711) Challenge ambiguous grouping · [August 107 L2996-3000](MASTER-BUILD-SPEC-2026-08.md#L2996-L3000) · [August E2 L7305-7308](MASTER-BUILD-SPEC-2026-08.md#L7305-L7308)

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

December [§2](roadmap/december-index.txt#L2) · [§13](roadmap/december-index.txt#L13)

August [69 · Universal draft engine](MASTER-BUILD-SPEC-2026-08.md#L2161) · [70 · Sign the Player auction rework](MASTER-BUILD-SPEC-2026-08.md#L2188) · [75 · World XI](MASTER-BUILD-SPEC-2026-08.md#L2294) · [76 · Build Your XI](MASTER-BUILD-SPEC-2026-08.md#L2314) · [113 · Fantasy Draft UX](MASTER-BUILD-SPEC-2026-08.md#L3078) · [D101 · Universal draft engine UI](MASTER-BUILD-SPEC-2026-08.md#L6352)

### D76 · Draft duel

- [ ] [D76.1](roadmap/december-index.txt#L561) Choose snake order · [August 2 L95-100](MASTER-BUILD-SPEC-2026-08.md#L95-L100) · [August 3 L150-154](MASTER-BUILD-SPEC-2026-08.md#L150-L154) · [August 3 L155-158](MASTER-BUILD-SPEC-2026-08.md#L155-L158) · [August 4 L189-193](MASTER-BUILD-SPEC-2026-08.md#L189-L193) · [August 69 L2163-2171](MASTER-BUILD-SPEC-2026-08.md#L2163-L2171) · [August B L4376-4385](MASTER-BUILD-SPEC-2026-08.md#L4376-L4385) · [August E3 L7320-7324](MASTER-BUILD-SPEC-2026-08.md#L7320-L7324) · [August P L7644-7648](MASTER-BUILD-SPEC-2026-08.md#L7644-L7648)
- [ ] [D76.2](roadmap/december-index.txt#L562) Ban a category
- [ ] [D76.3](roadmap/december-index.txt#L563) Steal with preset limits
- [ ] [D76.4](roadmap/december-index.txt#L564) Hide local opponent picks
- [ ] [D76.5](roadmap/december-index.txt#L565) Sim head-to-head · [August 70 L2200-2204](MASTER-BUILD-SPEC-2026-08.md#L2200-L2204) · [August 72 L2242-2245](MASTER-BUILD-SPEC-2026-08.md#L2242-L2245)
- [ ] [D76.6](roadmap/december-index.txt#L566) Rematch with sides reversed

### X081 · Squad builder

Check — A shared item can belong to saved squads without being duplicated.

- [ ] [X081.1](roadmap/december-index.txt#L1424) Select formation
- [ ] [X081.2](roadmap/december-index.txt#L1425) Preview chemistry links · [August 72 L2247-2252](MASTER-BUILD-SPEC-2026-08.md#L2247-L2252) · [August 76 L2322-2328](MASTER-BUILD-SPEC-2026-08.md#L2322-L2328)
- [ ] [X081.3](roadmap/december-index.txt#L1426) Choose active coach
- [ ] [X081.4](roadmap/december-index.txt#L1427) Fill cheapest eligible bench
- [ ] [X081.5](roadmap/december-index.txt#L1428) Validate restrictions · [August 75 L2296-2305](MASTER-BUILD-SPEC-2026-08.md#L2296-L2305) · [August 75 L2307-2310](MASTER-BUILD-SPEC-2026-08.md#L2307-L2310) · [August 76 L2316-2320](MASTER-BUILD-SPEC-2026-08.md#L2316-L2320) · [August 76 L2330-2331](MASTER-BUILD-SPEC-2026-08.md#L2330-L2331) · [August D73 L5929-5937](MASTER-BUILD-SPEC-2026-08.md#L5929-L5937) · [Partial](../scripts/simSquadDealTopic.mjs) — Squad Deal reserves an eligible player for every open slot before dealing cases and offers. All 73 playable offline combinations finished in both orders. World XI separates wide midfielders from wing-backs, checks verified roles and gives archive draws players from one market year. Validate restrictions separately for the shared card collection.
- [ ] [X081.6](roadmap/december-index.txt#L1429) Save themed lineup
- [ ] [X081.7](roadmap/december-index.txt#L1430) Duplicate squad
- [ ] [X081.8](roadmap/december-index.txt#L1431) Restore prior version

### X110 · Draft party

Check — An expired timer and manual pick cannot consume two slots.

- [ ] [X110.1](roadmap/december-index.txt#L1714) Choose hidden picks
- [ ] [X110.2](roadmap/december-index.txt#L1715) Set pick timer · [August D101 L6354-6358](MASTER-BUILD-SPEC-2026-08.md#L6354-L6358) · [August D111 L6523-6530](MASTER-BUILD-SPEC-2026-08.md#L6523-L6530)
- [ ] [X110.3](roadmap/december-index.txt#L1716) Allow one veto
- [ ] [X110.4](roadmap/december-index.txt#L1717) Set budget · [August 69 L2175-2184](MASTER-BUILD-SPEC-2026-08.md#L2175-L2184) · [August 113 L3087-3088](MASTER-BUILD-SPEC-2026-08.md#L3087-L3088) · [August D101 L6354-6358](MASTER-BUILD-SPEC-2026-08.md#L6354-L6358) · [August D111 L6523-6530](MASTER-BUILD-SPEC-2026-08.md#L6523-L6530)
- [ ] [X110.5](roadmap/december-index.txt#L1718) Auto-pick on timeout · [August D111 L6523-6530](MASTER-BUILD-SPEC-2026-08.md#L6523-L6530)
- [ ] [X110.6](roadmap/december-index.txt#L1719) Review draft order · [August 113 L3087-3088](MASTER-BUILD-SPEC-2026-08.md#L3087-L3088)
- [ ] [X110.7](roadmap/december-index.txt#L1720) Compare judges
- [ ] [X110.8](roadmap/december-index.txt#L1721) Rotate first pick

## Conquest, rebuilds and strategy games

December [§2](roadmap/december-index.txt#L2) · [§27](roadmap/december-index.txt#L27)

August [65 · Conquest engine 2.0](MASTER-BUILD-SPEC-2026-08.md#L2052) · [66 · Conquest gameplay](MASTER-BUILD-SPEC-2026-08.md#L2088) · [67 · NBA / NFL / MLB / NHL Conquest](MASTER-BUILD-SPEC-2026-08.md#L2109) · [78 · Rebuild 2.0](MASTER-BUILD-SPEC-2026-08.md#L2352) · [79 · Rebuild loop](MASTER-BUILD-SPEC-2026-08.md#L2382) · [80 · Stadium Tycoon / Sports Empire](MASTER-BUILD-SPEC-2026-08.md#L2413) · [81 · Sports Empire idle loop](MASTER-BUILD-SPEC-2026-08.md#L2443) · [89 · Tower defense, athlete heroes](MASTER-BUILD-SPEC-2026-08.md#L2598) · [143 · New game idea: Manager Hot Seat](MASTER-BUILD-SPEC-2026-08.md#L3609) · [146 · New game idea: Franchise Rescue](MASTER-BUILD-SPEC-2026-08.md#L3645) · [147 · New game idea: Dynasty Killer](MASTER-BUILD-SPEC-2026-08.md#L3653) · [148 · New game idea: Sports Court](MASTER-BUILD-SPEC-2026-08.md#L3659) · [D106 · Conquest data model](MASTER-BUILD-SPEC-2026-08.md#L6437) · [D107 · Conquest map UI](MASTER-BUILD-SPEC-2026-08.md#L6457) · [D108 · Conquest map history](MASTER-BUILD-SPEC-2026-08.md#L6475) · [D109 · Conquest multiplayer](MASTER-BUILD-SPEC-2026-08.md#L6487) · [D114 · Tower defense architecture](MASTER-BUILD-SPEC-2026-08.md#L6561) · [D115 · Tower defense game loop](MASTER-BUILD-SPEC-2026-08.md#L6578) · [D116 · Sports Empire architecture](MASTER-BUILD-SPEC-2026-08.md#L6593) · [D117 · Sports Empire economy](MASTER-BUILD-SPEC-2026-08.md#L6612)

### D80 · Challenges

- [ ] [D80.1](roadmap/december-index.txt#L589) Create budget rebuild · [August 79 L2384-2387](MASTER-BUILD-SPEC-2026-08.md#L2384-L2387) · [August 79 L2402-2405](MASTER-BUILD-SPEC-2026-08.md#L2402-L2405) · [August D149 L7108-7113](MASTER-BUILD-SPEC-2026-08.md#L7108-L7113)
- [ ] [D80.2](roadmap/december-index.txt#L590) Try academy-only season · [August D149 L7108-7113](MASTER-BUILD-SPEC-2026-08.md#L7108-L7113)
- [ ] [D80.3](roadmap/december-index.txt#L591) Escape last-place scenario · [August 146 L3647-3649](MASTER-BUILD-SPEC-2026-08.md#L3647-L3649)
- [ ] [D80.4](roadmap/december-index.txt#L592) Set one-club career
- [ ] [D80.5](roadmap/december-index.txt#L593) Share rules and seed · [August 2 L88-94](MASTER-BUILD-SPEC-2026-08.md#L88-L94) · [August 160 L3865-3870](MASTER-BUILD-SPEC-2026-08.md#L3865-L3870) · [August 162 L3915-3917](MASTER-BUILD-SPEC-2026-08.md#L3915-L3917) · [August 174 L4141-4148](MASTER-BUILD-SPEC-2026-08.md#L4141-L4148) · [August D122 L6687-6695](MASTER-BUILD-SPEC-2026-08.md#L6687-L6695) · [August D162 L7263-7268](MASTER-BUILD-SPEC-2026-08.md#L7263-L7268) · [August O L7601-7607](MASTER-BUILD-SPEC-2026-08.md#L7601-L7607)
- [ ] [D80.6](roadmap/december-index.txt#L594) Compare equal-settings results · [August 138 L3545-3550](MASTER-BUILD-SPEC-2026-08.md#L3545-L3550) · [August 139 L3564-3566](MASTER-BUILD-SPEC-2026-08.md#L3564-L3566) · [August Q L7671-7675](MASTER-BUILD-SPEC-2026-08.md#L7671-L7675)

## Arcade and party games

December [§2](roadmap/december-index.txt#L2) · [§10](roadmap/december-index.txt#L10)

August [82 · Interactive sports arcade engine](MASTER-BUILD-SPEC-2026-08.md#L2470) · [83 · Soccer arcade flagship](MASTER-BUILD-SPEC-2026-08.md#L2496) · [84 · Basketball arcade](MASTER-BUILD-SPEC-2026-08.md#L2528) · [85 · Football arcade](MASTER-BUILD-SPEC-2026-08.md#L2540) · [86 · Baseball arcade](MASTER-BUILD-SPEC-2026-08.md#L2553) · [87 · Hockey arcade](MASTER-BUILD-SPEC-2026-08.md#L2565) · [88 · Sports Party](MASTER-BUILD-SPEC-2026-08.md#L2576) · [D113 · Sports party architecture](MASTER-BUILD-SPEC-2026-08.md#L6548) · [167 · Definition of Done, Interactive Game](MASTER-BUILD-SPEC-2026-08.md#L3998)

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

December [§2](roadmap/december-index.txt#L2) · [§29](roadmap/december-index.txt#L29)

August [73 · Player Stock Market](MASTER-BUILD-SPEC-2026-08.md#L2256) · [98 · Card art system](MASTER-BUILD-SPEC-2026-08.md#L2789) · [99 · Sports Bingo + Draft + Cards shared data](MASTER-BUILD-SPEC-2026-08.md#L2818) · [132 · Virtual economy](MASTER-BUILD-SPEC-2026-08.md#L3435) · [133 · No pay-to-win core leaderboard](MASTER-BUILD-SPEC-2026-08.md#L3455) · [D102 · Card engine](MASTER-BUILD-SPEC-2026-08.md#L6374) · [D103 · Pack engine](MASTER-BUILD-SPEC-2026-08.md#L6395) · [D104 · Pack animation](MASTER-BUILD-SPEC-2026-08.md#L6407)

### D79 · Collection

- [ ] [D79.1](roadmap/december-index.txt#L582) Earn club pennants
- [ ] [D79.2](roadmap/december-index.txt#L583) Display rare feats · [August 1 L70-71](MASTER-BUILD-SPEC-2026-08.md#L70-L71) · [August 16 L734-741](MASTER-BUILD-SPEC-2026-08.md#L734-L741) · [August 137 L3532-3533](MASTER-BUILD-SPEC-2026-08.md#L3532-L3533) · [August 173 L4125-4135](MASTER-BUILD-SPEC-2026-08.md#L4125-L4135) · [August I L7437-7443](MASTER-BUILD-SPEC-2026-08.md#L7437-L7443)
- [ ] [D79.3](roadmap/december-index.txt#L584) Collect position mastery stamps
- [ ] [D79.4](roadmap/december-index.txt#L585) Pin favorite season · [August 1 L70-71](MASTER-BUILD-SPEC-2026-08.md#L70-L71)
- [ ] [D79.5](roadmap/december-index.txt#L586) Unlock original themes
- [ ] [D79.6](roadmap/december-index.txt#L587) Review missing achievements · [August 4 L168-176](MASTER-BUILD-SPEC-2026-08.md#L168-L176) · [August 11 L562-563](MASTER-BUILD-SPEC-2026-08.md#L562-L563) · [August 13 L636-644](MASTER-BUILD-SPEC-2026-08.md#L636-L644) · [August 16 L725-733](MASTER-BUILD-SPEC-2026-08.md#L725-L733) · [August 16 L742-745](MASTER-BUILD-SPEC-2026-08.md#L742-L745) · [August 16 L747-756](MASTER-BUILD-SPEC-2026-08.md#L747-L756) · [August 20 L884-887](MASTER-BUILD-SPEC-2026-08.md#L884-L887) · [August 125 L3296-3301](MASTER-BUILD-SPEC-2026-08.md#L3296-L3301) · [August 162 L3915-3917](MASTER-BUILD-SPEC-2026-08.md#L3915-L3917) · [August 173 L4125-4135](MASTER-BUILD-SPEC-2026-08.md#L4125-L4135) · [August B L4304-4307](MASTER-BUILD-SPEC-2026-08.md#L4304-L4307) · [August D8 L4707-4715](MASTER-BUILD-SPEC-2026-08.md#L4707-L4715) · [August D157 L7199-7207](MASTER-BUILD-SPEC-2026-08.md#L7199-L7207)

### X080 · Collection binder

Check — An equipped card cannot disappear in a bulk exchange.

- [ ] [X080.1](roadmap/december-index.txt#L1414) Sort by acquisition
- [ ] [X080.2](roadmap/december-index.txt#L1415) Filter by edition · [August 98 L2791-2797](MASTER-BUILD-SPEC-2026-08.md#L2791-L2797) · [August 99 L2820-2826](MASTER-BUILD-SPEC-2026-08.md#L2820-L2826) · [August D102 L6376-6384](MASTER-BUILD-SPEC-2026-08.md#L6376-L6384)
- [ ] [X080.3](roadmap/december-index.txt#L1416) Show duplicates · [August D102 L6386-6389](MASTER-BUILD-SPEC-2026-08.md#L6386-L6389)
- [ ] [X080.4](roadmap/december-index.txt#L1417) Mark favorite
- [ ] [X080.5](roadmap/december-index.txt#L1418) Exclude locked items
- [ ] [X080.6](roadmap/december-index.txt#L1419) Preview upgrade history
- [ ] [X080.7](roadmap/december-index.txt#L1420) Compare owned versions · [August 98 L2799-2806](MASTER-BUILD-SPEC-2026-08.md#L2799-L2806) · [August 99 L2820-2826](MASTER-BUILD-SPEC-2026-08.md#L2820-L2826) · [August D102 L6376-6384](MASTER-BUILD-SPEC-2026-08.md#L6376-L6384)
- [ ] [X080.8](roadmap/december-index.txt#L1421) See acquisition source · [August 2 L95-100](MASTER-BUILD-SPEC-2026-08.md#L95-L100) · [August 4 L189-193](MASTER-BUILD-SPEC-2026-08.md#L189-L193) · [August D102 L6386-6389](MASTER-BUILD-SPEC-2026-08.md#L6386-L6389)

### X082 · Earned rewards

Check — Use earned in-game rewards with exactly-once claims and no paid random purchases.

- [ ] [X082.1](roadmap/december-index.txt#L1434) Preview reward choices · [August 24 L997-1003](MASTER-BUILD-SPEC-2026-08.md#L997-L1003)
- [ ] [X082.2](roadmap/december-index.txt#L1435) Open earned bundle · [August 81 L2454-2462](MASTER-BUILD-SPEC-2026-08.md#L2454-L2462) · [August 97 L2776-2781](MASTER-BUILD-SPEC-2026-08.md#L2776-L2781) · [August 98 L2808-2812](MASTER-BUILD-SPEC-2026-08.md#L2808-L2812) · [August D1 L4535-4544](MASTER-BUILD-SPEC-2026-08.md#L4535-L4544)
- [ ] [X082.3](roadmap/december-index.txt#L1436) Skip reveal · [August 97 L2776-2781](MASTER-BUILD-SPEC-2026-08.md#L2776-L2781) · [August 98 L2808-2812](MASTER-BUILD-SPEC-2026-08.md#L2808-L2812)
- [ ] [X082.4](roadmap/december-index.txt#L1437) Resolve duplicate
- [ ] [X082.5](roadmap/december-index.txt#L1438) Choose alternate reward
- [ ] [X082.6](roadmap/december-index.txt#L1439) Claim objective group · [August 81 L2454-2462](MASTER-BUILD-SPEC-2026-08.md#L2454-L2462)
- [ ] [X082.7](roadmap/december-index.txt#L1440) Inspect reward log · [August D1 L4535-4544](MASTER-BUILD-SPEC-2026-08.md#L4535-L4544)
- [ ] [X082.8](roadmap/december-index.txt#L1441) Recover interrupted claim · [August 81 L2454-2462](MASTER-BUILD-SPEC-2026-08.md#L2454-L2462)

### X083 · Upgrade paths

Check — A partially complete upgrade survives device reload.

- [ ] [X083.1](roadmap/december-index.txt#L1444) Check eligible items
- [ ] [X083.2](roadmap/december-index.txt#L1445) Preview final attributes
- [ ] [X083.3](roadmap/december-index.txt#L1446) Choose branch
- [ ] [X083.4](roadmap/december-index.txt#L1447) Track objective stage
- [ ] [X083.5](roadmap/december-index.txt#L1448) Pause progress
- [ ] [X083.6](roadmap/december-index.txt#L1449) Inspect expiry policy
- [ ] [X083.7](roadmap/december-index.txt#L1450) Compare cosmetic variants · [August 24 L997-1003](MASTER-BUILD-SPEC-2026-08.md#L997-L1003)
- [ ] [X083.8](roadmap/december-index.txt#L1451) Claim evolved item · [August D1 L4535-4544](MASTER-BUILD-SPEC-2026-08.md#L4535-L4544)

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

December [§2](roadmap/december-index.txt#L2) · [§6](roadmap/december-index.txt#L6) · [§28](roadmap/december-index.txt#L28)

August [14 · Ball IQ](MASTER-BUILD-SPEC-2026-08.md#L670) · [15 · Streak system](MASTER-BUILD-SPEC-2026-08.md#L696) · [16 · Achievement system](MASTER-BUILD-SPEC-2026-08.md#L723) · [103 · Daily game engine](MASTER-BUILD-SPEC-2026-08.md#L2900) · [104 · Global leaderboard](MASTER-BUILD-SPEC-2026-08.md#L2920) · [105 · Point system](MASTER-BUILD-SPEC-2026-08.md#L2946) · [136 · Seasonal platform](MASTER-BUILD-SPEC-2026-08.md#L3508) · [137 · DoUKnowBall Hall of Fame](MASTER-BUILD-SPEC-2026-08.md#L3525) · [173 · The Meta-Game](MASTER-BUILD-SPEC-2026-08.md#L4113) · [D4 · Example Game Result Table](MASTER-BUILD-SPEC-2026-08.md#L4617) · [D5 · Leaderboard Architecture](MASTER-BUILD-SPEC-2026-08.md#L4641) · [D6 · Score Normalization](MASTER-BUILD-SPEC-2026-08.md#L4666) · [D7 · XP vs Score](MASTER-BUILD-SPEC-2026-08.md#L4685) · [D13 · Daily Puzzle Generation](MASTER-BUILD-SPEC-2026-08.md#L4830) · [D14 · Puzzle Generation Tests](MASTER-BUILD-SPEC-2026-08.md#L4845) · [D137 · QA test matrix for leaderboards](MASTER-BUILD-SPEC-2026-08.md#L6931)

### D77 · Daily and endless

- [ ] [D77.1](roadmap/december-index.txt#L568) Play dated seed · [August 1 L64-65](MASTER-BUILD-SPEC-2026-08.md#L64-L65) · [August 2 L88-94](MASTER-BUILD-SPEC-2026-08.md#L88-L94) · [August 4 L177-183](MASTER-BUILD-SPEC-2026-08.md#L177-L183) · [August 11 L534-539](MASTER-BUILD-SPEC-2026-08.md#L534-L539) · [August 17 L762-770](MASTER-BUILD-SPEC-2026-08.md#L762-L770) · [August 18 L808-813](MASTER-BUILD-SPEC-2026-08.md#L808-L813) · [August 74 L2286-2290](MASTER-BUILD-SPEC-2026-08.md#L2286-L2290) · [August 103 L2902-2907](MASTER-BUILD-SPEC-2026-08.md#L2902-L2907) · [August 103 L2908-2914](MASTER-BUILD-SPEC-2026-08.md#L2908-L2914) · [August 138 L3542-3544](MASTER-BUILD-SPEC-2026-08.md#L3542-L3544) · [August 153 L3717-3718](MASTER-BUILD-SPEC-2026-08.md#L3717-L3718) · [August 157 L3782-3784](MASTER-BUILD-SPEC-2026-08.md#L3782-L3784) · [August 168 L4020-4027](MASTER-BUILD-SPEC-2026-08.md#L4020-L4027) · [August B L4320-4325](MASTER-BUILD-SPEC-2026-08.md#L4320-L4325) · [August D1 L4495-4506](MASTER-BUILD-SPEC-2026-08.md#L4495-L4506) · [August D4 L4619-4627](MASTER-BUILD-SPEC-2026-08.md#L4619-L4627) · [August D8 L4716-4720](MASTER-BUILD-SPEC-2026-08.md#L4716-L4720) · [August D13 L4832-4836](MASTER-BUILD-SPEC-2026-08.md#L4832-L4836) · [August D13 L4837-4839](MASTER-BUILD-SPEC-2026-08.md#L4837-L4839) · [August D45 L5475-5480](MASTER-BUILD-SPEC-2026-08.md#L5475-L5480) · [August D137 L6933-6939](MASTER-BUILD-SPEC-2026-08.md#L6933-L6939) · [August D152 L7148-7152](MASTER-BUILD-SPEC-2026-08.md#L7148-L7152)
- [ ] [D77.2](roadmap/december-index.txt#L569) Practice archived rounds · [August 103 L2916](MASTER-BUILD-SPEC-2026-08.md#L2916) · [August D13 L4840-4841](MASTER-BUILD-SPEC-2026-08.md#L4840-L4841)
- [ ] [D77.3](roadmap/december-index.txt#L570) Select endless difficulty · [August 17 L762-770](MASTER-BUILD-SPEC-2026-08.md#L762-L770) · [August 18 L808-813](MASTER-BUILD-SPEC-2026-08.md#L808-L813) · [August 103 L2916](MASTER-BUILD-SPEC-2026-08.md#L2916) · [August 106 L2981-2985](MASTER-BUILD-SPEC-2026-08.md#L2981-L2985) · [August 106 L2986-2990](MASTER-BUILD-SPEC-2026-08.md#L2986-L2990) · [August 109 L3032-3035](MASTER-BUILD-SPEC-2026-08.md#L3032-L3035)
- [ ] [D77.4](roadmap/december-index.txt#L571) Take an untimed run
- [ ] [D77.5](roadmap/december-index.txt#L572) Resume interrupted round · [August 103 L2908-2914](MASTER-BUILD-SPEC-2026-08.md#L2908-L2914) · [August 157 L3786-3789](MASTER-BUILD-SPEC-2026-08.md#L3786-L3789) · [August D15 L4864-4869](MASTER-BUILD-SPEC-2026-08.md#L4864-L4869) · [August D134 L6876-6879](MASTER-BUILD-SPEC-2026-08.md#L6876-L6879) · [August D152 L7148-7152](MASTER-BUILD-SPEC-2026-08.md#L7148-L7152)
- [ ] [D77.6](roadmap/december-index.txt#L573) View personal streak calendar · [August 1 L64-65](MASTER-BUILD-SPEC-2026-08.md#L64-L65) · [August 2 L88-94](MASTER-BUILD-SPEC-2026-08.md#L88-L94) · [August 11 L562-563](MASTER-BUILD-SPEC-2026-08.md#L562-L563) · [August 13 L621-625](MASTER-BUILD-SPEC-2026-08.md#L621-L625) · [August 13 L666](MASTER-BUILD-SPEC-2026-08.md#L666) · [August 15 L698-704](MASTER-BUILD-SPEC-2026-08.md#L698-L704) · [August 15 L705-706](MASTER-BUILD-SPEC-2026-08.md#L705-L706) · [August 15 L708-711](MASTER-BUILD-SPEC-2026-08.md#L708-L711) · [August 15 L713-719](MASTER-BUILD-SPEC-2026-08.md#L713-L719) · [August 16 L725-733](MASTER-BUILD-SPEC-2026-08.md#L725-L733) · [August 125 L3296-3301](MASTER-BUILD-SPEC-2026-08.md#L3296-L3301) · [August 137 L3527-3531](MASTER-BUILD-SPEC-2026-08.md#L3527-L3531) · [August 153 L3720-3726](MASTER-BUILD-SPEC-2026-08.md#L3720-L3726) · [August 173 L4115-4124](MASTER-BUILD-SPEC-2026-08.md#L4115-L4124) · [August D3 L4602-4611](MASTER-BUILD-SPEC-2026-08.md#L4602-L4611)

### D78 · Cross-mode

- [ ] [D78.1](roadmap/december-index.txt#L575) Turn a lineup into exhibition · [August 72 L2242-2245](MASTER-BUILD-SPEC-2026-08.md#L2242-L2245)
- [ ] [D78.2](roadmap/december-index.txt#L576) Import a career athlete into sandbox
- [ ] [D78.3](roadmap/december-index.txt#L577) Replay historic save moment
- [ ] [D78.4](roadmap/december-index.txt#L578) Take over a struggling AI club in a copy
- [ ] [D78.5](roadmap/december-index.txt#L579) Play trivia about own save · [August 107 L2996-3000](MASTER-BUILD-SPEC-2026-08.md#L2996-L3000) · [Partial](../src/test/soccerPhoneQuiz.test.tsx) — In Soccer Career, play three questions about your own save, switch languages after a choice and review the result. Check the reward and reopen the save. Shared scoring records cannot create another correct option. Other sports still need review.
- [ ] [D78.6](roadmap/december-index.txt#L580) Follow a graduate into pro career · [August 91 L2655-2660](MASTER-BUILD-SPEC-2026-08.md#L2655-L2660) · [August 91 L2662-2664](MASTER-BUILD-SPEC-2026-08.md#L2662-L2664) · [August 91 L2666](MASTER-BUILD-SPEC-2026-08.md#L2666)

### X090 · Season ladder

Check — Unranked matches cannot change ladder placement.

- [ ] [X090.1](roadmap/december-index.txt#L1514) Inspect placement progress · [August 136 L3510-3514](MASTER-BUILD-SPEC-2026-08.md#L3510-L3514)
- [ ] [X090.2](roadmap/december-index.txt#L1515) Choose ranked or casual
- [ ] [X090.3](roadmap/december-index.txt#L1516) View promotion conditions
- [ ] [X090.4](roadmap/december-index.txt#L1517) Track remaining fixtures
- [ ] [X090.5](roadmap/december-index.txt#L1518) Check tiebreak
- [ ] [X090.6](roadmap/december-index.txt#L1519) Read season reset policy
- [ ] [X090.7](roadmap/december-index.txt#L1520) Inspect previous finishes · [August 136 L3521](MASTER-BUILD-SPEC-2026-08.md#L3521)
- [ ] [X090.8](roadmap/december-index.txt#L1521) Claim cosmetic banner · [August D120 L6663-6670](MASTER-BUILD-SPEC-2026-08.md#L6663-L6670)

## Custom worlds, community tools and safety

December [§27](roadmap/december-index.txt#L27) · [§29](roadmap/december-index.txt#L29)

August [119 · Legal / rights safeguards](MASTER-BUILD-SPEC-2026-08.md#L3171) · [121 · AI usage policy](MASTER-BUILD-SPEC-2026-08.md#L3203) · [130 · Security](MASTER-BUILD-SPEC-2026-08.md#L3398) · [131 · Anti-cheat](MASTER-BUILD-SPEC-2026-08.md#L3420) · [D52 · Moderation system](MASTER-BUILD-SPEC-2026-08.md#L5589) · [D53 · Reserved names](MASTER-BUILD-SPEC-2026-08.md#L5610) · [D78 · Custom league and god mode](MASTER-BUILD-SPEC-2026-08.md#L5991) · [D112 · Chat safety](MASTER-BUILD-SPEC-2026-08.md#L6534)

### D81 · Commissioner

- [ ] [D81.1](roadmap/december-index.txt#L596) Create fictional league · [August 3 L121-126](MASTER-BUILD-SPEC-2026-08.md#L121-L126) · [August D78 L6003-6007](MASTER-BUILD-SPEC-2026-08.md#L6003-L6007) · [August P L7633-7638](MASTER-BUILD-SPEC-2026-08.md#L7633-L7638)
- [ ] [D81.2](roadmap/december-index.txt#L597) Choose schedule format · [August 64 L2048](MASTER-BUILD-SPEC-2026-08.md#L2048) · [August D78 L5993-5996](MASTER-BUILD-SPEC-2026-08.md#L5993-L5996)
- [ ] [D81.3](roadmap/december-index.txt#L598) Edit draft order
- [ ] [D81.4](roadmap/december-index.txt#L599) Expand league · [August 64 L2048](MASTER-BUILD-SPEC-2026-08.md#L2048) · [August D78 L5993-5996](MASTER-BUILD-SPEC-2026-08.md#L5993-L5996)
- [ ] [D81.5](roadmap/december-index.txt#L600) Realign divisions · [August 3 L121-126](MASTER-BUILD-SPEC-2026-08.md#L121-L126) · [August D78 L5993-5996](MASTER-BUILD-SPEC-2026-08.md#L5993-L5996) · [Partial](../src/test/clubManagerHistoricEditor.test.ts) — Swap eligible clubs between leagues in the current and four historical editions. Check league sizes, invalid memberships, the board rankings, all home and away fixtures, other tables and the following summer. Wider commissioner rules remain.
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
- [ ] [X112.2](roadmap/december-index.txt#L1735) Set roster limits · [August 69 L2173](MASTER-BUILD-SPEC-2026-08.md#L2173)
- [ ] [X112.3](roadmap/december-index.txt#L1736) Choose scoring edition · [August D12 L4824-4826](MASTER-BUILD-SPEC-2026-08.md#L4824-L4826) · [August D78 L5997-6001](MASTER-BUILD-SPEC-2026-08.md#L5997-L6001)
- [ ] [X112.4](roadmap/december-index.txt#L1737) Edit promotion slots · [August D78 L5997-6001](MASTER-BUILD-SPEC-2026-08.md#L5997-L6001)
- [ ] [X112.5](roadmap/december-index.txt#L1738) Set season length · [August 64 L2048](MASTER-BUILD-SPEC-2026-08.md#L2048) · [August 171 L4093](MASTER-BUILD-SPEC-2026-08.md#L4093) · [August C L4432-4439](MASTER-BUILD-SPEC-2026-08.md#L4432-L4439)
- [ ] [X112.6](roadmap/december-index.txt#L1739) Check impossible pairings · [August 171 L4089-4091](MASTER-BUILD-SPEC-2026-08.md#L4089-L4091) · [August D93 L6235](MASTER-BUILD-SPEC-2026-08.md#L6235) · [Partial](../src/lib/clubManagerMembership.ts) — Reject a division with the wrong size, mixed editions, missing clubs and duplicate members. Still need full custom format and calendar validation.
- [ ] [X112.7](roadmap/december-index.txt#L1740) Run test season · [August 171 L4089-4091](MASTER-BUILD-SPEC-2026-08.md#L4089-L4091) · [August C L4432-4439](MASTER-BUILD-SPEC-2026-08.md#L4432-L4439)
- [ ] [X112.8](roadmap/december-index.txt#L1741) Save version · [August 6 L326-333](MASTER-BUILD-SPEC-2026-08.md#L326-L333) · [August D12 L4817-4822](MASTER-BUILD-SPEC-2026-08.md#L4817-L4822) · [August D100 L6344-6348](MASTER-BUILD-SPEC-2026-08.md#L6344-L6348)

### X113 · Content editor

Check — Invalid rows are reported with recoverable line references.

- [ ] [X113.1](roadmap/december-index.txt#L1744) Create fictional athlete · [August 119 L3187](MASTER-BUILD-SPEC-2026-08.md#L3187)
- [ ] [X113.2](roadmap/december-index.txt#L1745) Bulk edit by team · [August D78 L6003-6007](MASTER-BUILD-SPEC-2026-08.md#L6003-L6007)
- [ ] [X113.3](roadmap/december-index.txt#L1746) Preview import errors · [August B L4309-4318](MASTER-BUILD-SPEC-2026-08.md#L4309-L4318) · [August D18 L4913-4917](MASTER-BUILD-SPEC-2026-08.md#L4913-L4917)
- [ ] [X113.4](roadmap/december-index.txt#L1747) Map duplicate identities · [August 6 L253-264](MASTER-BUILD-SPEC-2026-08.md#L253-L264) · [August D2 L4569-4572](MASTER-BUILD-SPEC-2026-08.md#L4569-L4572) · [August D18 L4913-4917](MASTER-BUILD-SPEC-2026-08.md#L4913-L4917)
- [ ] [X113.5](roadmap/december-index.txt#L1748) Design original uniform
- [ ] [X113.6](roadmap/december-index.txt#L1749) Set contrast fallback
- [ ] [X113.7](roadmap/december-index.txt#L1750) Manage roster versions · [August 4 L177-183](MASTER-BUILD-SPEC-2026-08.md#L177-L183) · [August 6 L302-308](MASTER-BUILD-SPEC-2026-08.md#L302-L308) · [August 6 L334-337](MASTER-BUILD-SPEC-2026-08.md#L334-L337) · [August 26 L1062](MASTER-BUILD-SPEC-2026-08.md#L1062) · [August 117 L3140-3145](MASTER-BUILD-SPEC-2026-08.md#L3140-L3145) · [August 155 L3751-3757](MASTER-BUILD-SPEC-2026-08.md#L3751-L3757) · [August 171 L4084-4087](MASTER-BUILD-SPEC-2026-08.md#L4084-L4087) · [August B L4309-4318](MASTER-BUILD-SPEC-2026-08.md#L4309-L4318) · [August D1 L4489-4493](MASTER-BUILD-SPEC-2026-08.md#L4489-L4493) · [August D2 L4569-4572](MASTER-BUILD-SPEC-2026-08.md#L4569-L4572) · [August D18 L4918-4923](MASTER-BUILD-SPEC-2026-08.md#L4918-L4923) · [August D20 L4952-4955](MASTER-BUILD-SPEC-2026-08.md#L4952-L4955) · [August D136 L6920-6927](MASTER-BUILD-SPEC-2026-08.md#L6920-L6927) · [August P L7633-7638](MASTER-BUILD-SPEC-2026-08.md#L7633-L7638)
- [ ] [X113.8](roadmap/december-index.txt#L1751) Export private pack

### X114 · Challenge creator

Check — A changed route receives a separate leaderboard.

- [ ] [X114.1](roadmap/december-index.txt#L1754) Place checkpoints
- [ ] [X114.2](roadmap/december-index.txt#L1755) Set time limit · [August 134 L3473-3478](MASTER-BUILD-SPEC-2026-08.md#L3473-L3478)
- [ ] [X114.3](roadmap/december-index.txt#L1756) Choose eligible equipment
- [ ] [X114.4](roadmap/december-index.txt#L1757) Test route
- [ ] [X114.5](roadmap/december-index.txt#L1758) Require creator completion
- [ ] [X114.6](roadmap/december-index.txt#L1759) Add accessible text cues
- [ ] [X114.7](roadmap/december-index.txt#L1760) Preview challenge code
- [ ] [X114.8](roadmap/december-index.txt#L1761) Retire published version

### X115 · Community safety

Check — Blocking removes the affected interactions across linked views.

- [ ] [X115.1](roadmap/december-index.txt#L1764) Choose private profile · [August 0 L30-33](MASTER-BUILD-SPEC-2026-08.md#L30-L33) · [August 101 L2870-2875](MASTER-BUILD-SPEC-2026-08.md#L2870-L2875) · [August 102 L2896](MASTER-BUILD-SPEC-2026-08.md#L2896) · [August 104 L2929-2933](MASTER-BUILD-SPEC-2026-08.md#L2929-L2933) · [August B L4387-4395](MASTER-BUILD-SPEC-2026-08.md#L4387-L4395) · [August D1 L4465-4476](MASTER-BUILD-SPEC-2026-08.md#L4465-L4476) · [August D54 L5634-5639](MASTER-BUILD-SPEC-2026-08.md#L5634-L5639)
- [ ] [X115.2](roadmap/december-index.txt#L1765) Restrict invitations
- [ ] [X115.3](roadmap/december-index.txt#L1766) Mute opponent · [August D54 L5634-5639](MASTER-BUILD-SPEC-2026-08.md#L5634-L5639) · [August D112 L6536-6539](MASTER-BUILD-SPEC-2026-08.md#L6536-L6539)
- [ ] [X115.4](roadmap/december-index.txt#L1767) Block contact · [August D54 L5627-5632](MASTER-BUILD-SPEC-2026-08.md#L5627-L5632) · [August D55 L5645-5649](MASTER-BUILD-SPEC-2026-08.md#L5645-L5649) · [August D112 L6536-6539](MASTER-BUILD-SPEC-2026-08.md#L6536-L6539) · [August D137 L6940-6943](MASTER-BUILD-SPEC-2026-08.md#L6940-L6943)
- [ ] [X115.5](roadmap/december-index.txt#L1768) Report content · [August 0 L30-33](MASTER-BUILD-SPEC-2026-08.md#L30-L33) · [August 12 L602-605](MASTER-BUILD-SPEC-2026-08.md#L602-L605) · [August 122 L3236](MASTER-BUILD-SPEC-2026-08.md#L3236) · [August B L4387-4395](MASTER-BUILD-SPEC-2026-08.md#L4387-L4395) · [August D52 L5591-5598](MASTER-BUILD-SPEC-2026-08.md#L5591-L5598) · [August D112 L6536-6539](MASTER-BUILD-SPEC-2026-08.md#L6536-L6539) · [August D127 L6763-6766](MASTER-BUILD-SPEC-2026-08.md#L6763-L6766)
- [ ] [X115.6](roadmap/december-index.txt#L1769) Hide user creations
- [ ] [X115.7](roadmap/december-index.txt#L1770) Request review · [August 122 L3236](MASTER-BUILD-SPEC-2026-08.md#L3236) · [August 131 L3430-3431](MASTER-BUILD-SPEC-2026-08.md#L3430-L3431) · [August D52 L5600-5606](MASTER-BUILD-SPEC-2026-08.md#L5600-L5606) · [August D163 L7284-7286](MASTER-BUILD-SPEC-2026-08.md#L7284-L7286)
- [ ] [X115.8](roadmap/december-index.txt#L1771) See moderation outcome · [August 12 L602-605](MASTER-BUILD-SPEC-2026-08.md#L602-L605) · [August 122 L3236](MASTER-BUILD-SPEC-2026-08.md#L3236) · [August D1 L4556-4563](MASTER-BUILD-SPEC-2026-08.md#L4556-L4563) · [August D52 L5600-5606](MASTER-BUILD-SPEC-2026-08.md#L5600-L5606) · [August D127 L6763-6766](MASTER-BUILD-SPEC-2026-08.md#L6763-L6766)

## Multiplayer, friends, identity and sharing

December [§27](roadmap/december-index.txt#L27) · [§29](roadmap/december-index.txt#L29)

August [12 · User identity system (usernames)](MASTER-BUILD-SPEC-2026-08.md#L574) · [13 · Profile system](MASTER-BUILD-SPEC-2026-08.md#L609) · [90 · Multiplayer private rooms](MASTER-BUILD-SPEC-2026-08.md#L2626) · [101 · Social layer](MASTER-BUILD-SPEC-2026-08.md#L2857) · [102 · Share cards](MASTER-BUILD-SPEC-2026-08.md#L2879) · [134 · Social challenges](MASTER-BUILD-SPEC-2026-08.md#L3471) · [135 · Private leagues](MASTER-BUILD-SPEC-2026-08.md#L3487) · [138 · Daily social event](MASTER-BUILD-SPEC-2026-08.md#L3540) · [D3 · Example User Table](MASTER-BUILD-SPEC-2026-08.md#L4591) · [D54 · Friend system](MASTER-BUILD-SPEC-2026-08.md#L5625) · [D55 · Blocking](MASTER-BUILD-SPEC-2026-08.md#L5643) · [D56 · Notification system](MASTER-BUILD-SPEC-2026-08.md#L5653) · [D110 · Private room architecture](MASTER-BUILD-SPEC-2026-08.md#L6503) · [D111 · Multiplayer anti-cheat](MASTER-BUILD-SPEC-2026-08.md#L6521) · [D112 · Chat safety](MASTER-BUILD-SPEC-2026-08.md#L6534) · [D119 · Animated profile](MASTER-BUILD-SPEC-2026-08.md#L6648) · [D120 · Profile cosmetics](MASTER-BUILD-SPEC-2026-08.md#L6661) · [D121 · Sharing](MASTER-BUILD-SPEC-2026-08.md#L6674) · [D122 · Invite flow](MASTER-BUILD-SPEC-2026-08.md#L6685) · [D123 · Friend leaderboard](MASTER-BUILD-SPEC-2026-08.md#L6699) · [D126 · Notification preferences](MASTER-BUILD-SPEC-2026-08.md#L6739) · [J · Social result copy](MASTER-BUILD-SPEC-2026-08.md#L7458)

### D82 · Friends

- [ ] [D82.1](roadmap/december-index.txt#L603) Invite private league · [August 20 L884-887](MASTER-BUILD-SPEC-2026-08.md#L884-L887) · [August 90 L2628-2634](MASTER-BUILD-SPEC-2026-08.md#L2628-L2634) · [August 101 L2865-2868](MASTER-BUILD-SPEC-2026-08.md#L2865-L2868) · [August 135 L3497](MASTER-BUILD-SPEC-2026-08.md#L3497) · [August 160 L3865-3870](MASTER-BUILD-SPEC-2026-08.md#L3865-L3870) · [August 163 L3923-3928](MASTER-BUILD-SPEC-2026-08.md#L3923-L3928) · [August 178 L4236-4240](MASTER-BUILD-SPEC-2026-08.md#L4236-L4240) · [August D1 L4524-4533](MASTER-BUILD-SPEC-2026-08.md#L4524-L4533) · [August D162 L7263-7268](MASTER-BUILD-SPEC-2026-08.md#L7263-L7268)
- [ ] [D82.2](roadmap/december-index.txt#L604) Set advance deadline · [August 90 L2648-2649](MASTER-BUILD-SPEC-2026-08.md#L2648-L2649)
- [ ] [D82.3](roadmap/december-index.txt#L605) Assign commissioner permissions · [August 90 L2628-2634](MASTER-BUILD-SPEC-2026-08.md#L2628-L2634)
- [ ] [D82.4](roadmap/december-index.txt#L606) Mark ready · [August 90 L2648-2649](MASTER-BUILD-SPEC-2026-08.md#L2648-L2649)
- [ ] [D82.5](roadmap/december-index.txt#L607) Delegate absence · [August 90 L2648-2649](MASTER-BUILD-SPEC-2026-08.md#L2648-L2649)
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

- [ ] [X091.1](roadmap/december-index.txt#L1524) Create private lobby · [August 90 L2628-2634](MASTER-BUILD-SPEC-2026-08.md#L2628-L2634) · [August 160 L3865-3870](MASTER-BUILD-SPEC-2026-08.md#L3865-L3870) · [August B L4376-4385](MASTER-BUILD-SPEC-2026-08.md#L4376-L4385) · [August D110 L6505-6512](MASTER-BUILD-SPEC-2026-08.md#L6505-L6512)
- [ ] [X091.2](roadmap/december-index.txt#L1525) Share expiring code · [August 90 L2628-2634](MASTER-BUILD-SPEC-2026-08.md#L2628-L2634) · [August D110 L6505-6512](MASTER-BUILD-SPEC-2026-08.md#L6505-L6512) · [August D110 L6513-6517](MASTER-BUILD-SPEC-2026-08.md#L6513-L6517)
- [ ] [X091.3](roadmap/december-index.txt#L1526) Choose side · [August 90 L2628-2634](MASTER-BUILD-SPEC-2026-08.md#L2628-L2634)
- [ ] [X091.4](roadmap/december-index.txt#L1527) Set input delay preference
- [ ] [X091.5](roadmap/december-index.txt#L1528) Agree to pause
- [ ] [X091.6](roadmap/december-index.txt#L1529) Request rematch
- [ ] [X091.7](roadmap/december-index.txt#L1530) Transfer host
- [ ] [X091.8](roadmap/december-index.txt#L1531) Report abandoned session

## Data, historical coverage, licensing and privacy

December [§6](roadmap/december-index.txt#L6) · [§29](roadmap/december-index.txt#L29)

August [7 · Data quality system](MASTER-BUILD-SPEC-2026-08.md#L360) · [117 · Historical era architecture](MASTER-BUILD-SPEC-2026-08.md#L3138) · [118 · Real-time data vs simulation data](MASTER-BUILD-SPEC-2026-08.md#L3155) · [119 · Legal / rights safeguards](MASTER-BUILD-SPEC-2026-08.md#L3171) · [120 · Player likeness / avatar strategy](MASTER-BUILD-SPEC-2026-08.md#L3191) · [121 · AI usage policy](MASTER-BUILD-SPEC-2026-08.md#L3203) · [130 · Security](MASTER-BUILD-SPEC-2026-08.md#L3398) · [154 · Data refresh pipeline](MASTER-BUILD-SPEC-2026-08.md#L3730) · [155 · Historical football database](MASTER-BUILD-SPEC-2026-08.md#L3749) · [156 · Current sports database](MASTER-BUILD-SPEC-2026-08.md#L3767) · [171 · External-Fact Verification Rule](MASTER-BUILD-SPEC-2026-08.md#L4082) · [C · Sources / Current-Fact References](MASTER-BUILD-SPEC-2026-08.md#L4422) · [D18 · Sports Data Import Pipeline](MASTER-BUILD-SPEC-2026-08.md#L4911) · [D19 · Data Diff View](MASTER-BUILD-SPEC-2026-08.md#L4934) · [D20 · Historical Snapshot Rule](MASTER-BUILD-SPEC-2026-08.md#L4945) · [D72 · Player position compatibility](MASTER-BUILD-SPEC-2026-08.md#L5914) · [D73 · Player eligibility](MASTER-BUILD-SPEC-2026-08.md#L5927) · [D74 · Current era roster policy](MASTER-BUILD-SPEC-2026-08.md#L5941) · [D75 · Sports data fallbacks](MASTER-BUILD-SPEC-2026-08.md#L5952) · [D127 · Legal/safety checkpoints](MASTER-BUILD-SPEC-2026-08.md#L6757) · [D128 · Rights-aware asset pipeline](MASTER-BUILD-SPEC-2026-08.md#L6772) · [D129 · Brand safety](MASTER-BUILD-SPEC-2026-08.md#L6785) · [D130 · Safer real-person game design](MASTER-BUILD-SPEC-2026-08.md#L6798) · [D136 · QA test matrix for historical modes](MASTER-BUILD-SPEC-2026-08.md#L6912)

## Search visibility, analytics, ads and live ticker

December [§26](roadmap/december-index.txt#L26) · [§28](roadmap/december-index.txt#L28) · [§29](roadmap/december-index.txt#L29)

August [9 · Live sports ticker](MASTER-BUILD-SPEC-2026-08.md#L419) · [20 · Analytics](MASTER-BUILD-SPEC-2026-08.md#L866) · [21 · SEO / indexing page clusters](MASTER-BUILD-SPEC-2026-08.md#L901) · [22 · Indexing audit](MASTER-BUILD-SPEC-2026-08.md#L936) · [23 · AdSense / ad safety](MASTER-BUILD-SPEC-2026-08.md#L958) · [24 · Casino decision](MASTER-BUILD-SPEC-2026-08.md#L986) · [115 · Sports ticker + game pages](MASTER-BUILD-SPEC-2026-08.md#L3109) · [158 · Observability](MASTER-BUILD-SPEC-2026-08.md#L3793) · [172 · Google / Ads / Search Rule of Thumb](MASTER-BUILD-SPEC-2026-08.md#L4097) · [D43 · Ticker source of truth](MASTER-BUILD-SPEC-2026-08.md#L5449) · [D44 · Live ticker failure modes](MASTER-BUILD-SPEC-2026-08.md#L5459) · [D46 · Game page SEO template](MASTER-BUILD-SPEC-2026-08.md#L5489) · [D47 · Structured data](MASTER-BUILD-SPEC-2026-08.md#L5511) · [D48 · Internal linking](MASTER-BUILD-SPEC-2026-08.md#L5524) · [D60 · Analytics dashboard](MASTER-BUILD-SPEC-2026-08.md#L5718) · [D61 · Flagship game KPIs](MASTER-BUILD-SPEC-2026-08.md#L5745) · [D62 · Game experimentation](MASTER-BUILD-SPEC-2026-08.md#L5767) · [D138 · QA test matrix for ticker](MASTER-BUILD-SPEC-2026-08.md#L6947) · [D139 · QA test matrix for ads](MASTER-BUILD-SPEC-2026-08.md#L6963) · [D140 · QA test matrix for SEO](MASTER-BUILD-SPEC-2026-08.md#L6981)

## Architecture, platform security and validation

December [§4](roadmap/december-index.txt#L4) · [§6](roadmap/december-index.txt#L6) · [§29](roadmap/december-index.txt#L29)

August [4 · Development strategy: reusable engines](MASTER-BUILD-SPEC-2026-08.md#L166) · [5 · Repository-first execution rule](MASTER-BUILD-SPEC-2026-08.md#L204) · [6 · Shared data model (player, team, league, season, competition)](MASTER-BUILD-SPEC-2026-08.md#L251) · [130 · Security](MASTER-BUILD-SPEC-2026-08.md#L3398) · [131 · Anti-cheat](MASTER-BUILD-SPEC-2026-08.md#L3420) · [D1 · Domain Model Overview](MASTER-BUILD-SPEC-2026-08.md#L4463) · [D2 · Database Design Principles](MASTER-BUILD-SPEC-2026-08.md#L4567) · [D3 · Example User Table](MASTER-BUILD-SPEC-2026-08.md#L4591) · [D4 · Example Game Result Table](MASTER-BUILD-SPEC-2026-08.md#L4617) · [D8 · API Layer](MASTER-BUILD-SPEC-2026-08.md#L4705) · [D9 · Server Authoritative Game Flow](MASTER-BUILD-SPEC-2026-08.md#L4741) · [D10 · Feature Flags](MASTER-BUILD-SPEC-2026-08.md#L4763) · [D11 · Game Registry](MASTER-BUILD-SPEC-2026-08.md#L4784) · [D12 · Game Versioning](MASTER-BUILD-SPEC-2026-08.md#L4815) · [D146 · Fix the root shared component](MASTER-BUILD-SPEC-2026-08.md#L7066)

## Product direction, coverage and sequencing

December [§1](roadmap/december-index.txt#L1) · [§2](roadmap/december-index.txt#L2) · [§3](roadmap/december-index.txt#L3) · [§30](roadmap/december-index.txt#L30) · [§31](roadmap/december-index.txt#L31) · [§32](roadmap/december-index.txt#L32) · [§33](roadmap/december-index.txt#L33) · [§35](roadmap/december-index.txt#L35)

August [0 · Executive directive and non-negotiable principles](MASTER-BUILD-SPEC-2026-08.md#L8) · [1 · Product vision and layers](MASTER-BUILD-SPEC-2026-08.md#L41) · [2 · Product north star](MASTER-BUILD-SPEC-2026-08.md#L78) · [3 · Current-product baseline and owner pain points](MASTER-BUILD-SPEC-2026-08.md#L109) · [4 · Development strategy: reusable engines](MASTER-BUILD-SPEC-2026-08.md#L166) · [5 · Repository-first execution rule](MASTER-BUILD-SPEC-2026-08.md#L204) · [92 · Game deprecation policy](MASTER-BUILD-SPEC-2026-08.md#L2670) · [160 · Product priority matrix](MASTER-BUILD-SPEC-2026-08.md#L3833) · [161 · 90-day build target](MASTER-BUILD-SPEC-2026-08.md#L3880) · [162 · 6-Month Target](MASTER-BUILD-SPEC-2026-08.md#L3907) · [163 · 12-Month Target](MASTER-BUILD-SPEC-2026-08.md#L3921) · [164 · Greatest Website Ever Quality Bar](MASTER-BUILD-SPEC-2026-08.md#L3935) · [169 · Product Philosophy](MASTER-BUILD-SPEC-2026-08.md#L4039) · [170 · Competitor Inspiration Rule](MASTER-BUILD-SPEC-2026-08.md#L4059) · [171 · External-Fact Verification Rule](MASTER-BUILD-SPEC-2026-08.md#L4082) · [172 · Google / Ads / Search Rule of Thumb](MASTER-BUILD-SPEC-2026-08.md#L4097) · [173 · The Meta-Game](MASTER-BUILD-SPEC-2026-08.md#L4113) · [174 · The Sports Life Loop](MASTER-BUILD-SPEC-2026-08.md#L4139) · [175 · The Biggest Product Opportunity](MASTER-BUILD-SPEC-2026-08.md#L4161) · [176 · Game Portfolio Strategy](MASTER-BUILD-SPEC-2026-08.md#L4182) · [177 · Final Vision](MASTER-BUILD-SPEC-2026-08.md#L4206) · [178 · Final Instruction to Claude Code](MASTER-BUILD-SPEC-2026-08.md#L4224) · [A · Owner's Priority Phrases Translated](MASTER-BUILD-SPEC-2026-08.md#L4261) · [B · Master Checklist](MASTER-BUILD-SPEC-2026-08.md#L4295) · [END · End of Master Specification (changelog, status)](MASTER-BUILD-SPEC-2026-08.md#L4452) · [D157 · First milestone: platform shell](MASTER-BUILD-SPEC-2026-08.md#L7197) · [D158 · Second milestone: Club Manager](MASTER-BUILD-SPEC-2026-08.md#L7218) · [D159 · Third milestone: Soccer Career](MASTER-BUILD-SPEC-2026-08.md#L7237) · [D160 · Fourth milestone: shared engines](MASTER-BUILD-SPEC-2026-08.md#L7243) · [D161 · Fifth milestone: expansion](MASTER-BUILD-SPEC-2026-08.md#L7249) · [D162 · Sixth milestone: personalization and social](MASTER-BUILD-SPEC-2026-08.md#L7261) · [D163 · Final product quality gate](MASTER-BUILD-SPEC-2026-08.md#L7272) · [E1 · Games to retire/rework](MASTER-BUILD-SPEC-2026-08.md#L7292) · [E2 · Games to maintain/expand](MASTER-BUILD-SPEC-2026-08.md#L7304) · [E3 · New flagship candidates](MASTER-BUILD-SPEC-2026-08.md#L7319) · [K · Implementation order by reusability](MASTER-BUILD-SPEC-2026-08.md#L7481) · [L · Claude Code operating instructions](MASTER-BUILD-SPEC-2026-08.md#L7497) · [M · AI coding agent rules](MASTER-BUILD-SPEC-2026-08.md#L7538) · [O · Success definition](MASTER-BUILD-SPEC-2026-08.md#L7589) · [P · Owner's feature translation matrix](MASTER-BUILD-SPEC-2026-08.md#L7625) · [Q · Final build commandment](MASTER-BUILD-SPEC-2026-08.md#L7661)

## Quality, balance and release safeguards

December [§28](roadmap/december-index.txt#L28) · [§29](roadmap/december-index.txt#L29) · [§34](roadmap/december-index.txt#L34)

August [124 · Testing strategy](MASTER-BUILD-SPEC-2026-08.md#L3271) · [125 · Core acceptance tests](MASTER-BUILD-SPEC-2026-08.md#L3294) · [126 · Performance acceptance](MASTER-BUILD-SPEC-2026-08.md#L3334) · [127 · Error handling](MASTER-BUILD-SPEC-2026-08.md#L3347) · [159 · Release process](MASTER-BUILD-SPEC-2026-08.md#L3813) · [164 · Greatest Website Ever Quality Bar](MASTER-BUILD-SPEC-2026-08.md#L3935) · [165 · Definition of Done, Game](MASTER-BUILD-SPEC-2026-08.md#L3956) · [166 · Definition of Done, Simulation](MASTER-BUILD-SPEC-2026-08.md#L3979) · [167 · Definition of Done, Interactive Game](MASTER-BUILD-SPEC-2026-08.md#L3998) · [168 · Regression Test List](MASTER-BUILD-SPEC-2026-08.md#L4018) · [D131 · Game design scorecard](MASTER-BUILD-SPEC-2026-08.md#L6808) · [D132 · Feature review](MASTER-BUILD-SPEC-2026-08.md#L6828) · [D133 · Bug priority](MASTER-BUILD-SPEC-2026-08.md#L6841) · [D134 · QA test matrix for games](MASTER-BUILD-SPEC-2026-08.md#L6866) · [D135 · QA test matrix for simulations](MASTER-BUILD-SPEC-2026-08.md#L6888) · [D136 · QA test matrix for historical modes](MASTER-BUILD-SPEC-2026-08.md#L6912) · [D137 · QA test matrix for leaderboards](MASTER-BUILD-SPEC-2026-08.md#L6931) · [D138 · QA test matrix for ticker](MASTER-BUILD-SPEC-2026-08.md#L6947) · [D139 · QA test matrix for ads](MASTER-BUILD-SPEC-2026-08.md#L6963) · [D140 · QA test matrix for SEO](MASTER-BUILD-SPEC-2026-08.md#L6981) · [D141 · Release notes](MASTER-BUILD-SPEC-2026-08.md#L6997) · [D147 · No fake depth](MASTER-BUILD-SPEC-2026-08.md#L7078) · [D148 · Explain consequences](MASTER-BUILD-SPEC-2026-08.md#L7092) · [D149 · Player agency](MASTER-BUILD-SPEC-2026-08.md#L7106) · [D150 · Fail for a reason](MASTER-BUILD-SPEC-2026-08.md#L7117) · [D151 · Difficulty rule](MASTER-BUILD-SPEC-2026-08.md#L7132) · [D152 · Never punish refresh](MASTER-BUILD-SPEC-2026-08.md#L7146) · [D153 · Server time](MASTER-BUILD-SPEC-2026-08.md#L7156) · [D154 · Mobile first for games](MASTER-BUILD-SPEC-2026-08.md#L7167) · [D155 · Accessibility first](MASTER-BUILD-SPEC-2026-08.md#L7178) · [D156 · Test happy and weird paths](MASTER-BUILD-SPEC-2026-08.md#L7184) · [I · Game result screen standard](MASTER-BUILD-SPEC-2026-08.md#L7435) · [N · Do-not-ship list](MASTER-BUILD-SPEC-2026-08.md#L7563)

## December scenarios

Check the linked actions together. Each range refers to the private December specification. Suggested tuning values need playtesting. A passing individual action does not establish that a full scenario works.

- [ ] **First minute and return** · L1870-1883 · [D01.1](roadmap/december-index.txt#L37) · [D01.5](roadmap/december-index.txt#L41) · [D42.6](roadmap/december-index.txt#L328) · [D78.1](roadmap/december-index.txt#L575) — Resume at a real decision. After finishing a season, open a replay or a roster challenge without altering the career.
- [ ] **Shared screens and controls** · L1884-1905 · [D05.1](roadmap/december-index.txt#L64) · [D83.3](roadmap/december-index.txt#L612) · [D83.5](roadmap/december-index.txt#L614) · [X118.1](roadmap/december-index.txt#L1794) — Check all nine screen layouts, safe areas, long names, keyboard focus, ad clearance and optional motion. Fit a 928 px play area between the desktop rails. Check stacked comparisons at 320 px and at 200% text.
- [ ] **Trade finder** · L1906-1920 · [D32.1](roadmap/december-index.txt#L253) · [D32.2](roadmap/december-index.txt#L254) · [D32.3](roadmap/december-index.txt#L255) · [D32.4](roadmap/december-index.txt#L256) · [D32.5](roadmap/december-index.txt#L257) · [D32.6](roadmap/december-index.txt#L258) · [D33.1](roadmap/december-index.txt#L260) · [D33.5](roadmap/december-index.txt#L264) · [D34.1](roadmap/december-index.txt#L267) — Compare protected packages and three seasons of payroll. Remove an asset in another session and reject the stale deal. Repeat with a soccer reserve, fee and personal terms. Test interrupted deals and rollover.
- [ ] **Ratings and role fit** · L1921-1928 · [D12.1](roadmap/december-index.txt#L113) · [D12.4](roadmap/december-index.txt#L116) · [D13.5](roadmap/december-index.txt#L124) · [D14.5](roadmap/december-index.txt#L131) — Reproduce the illustrative striker score of 82.8 displayed as 83. Compare another role at equal minutes. Test tendencies, scouting uncertainty, short appearances and formula history without double counting skills.
- [ ] **Skill paths and trait counters** · L1929-1944 · [D15.1](roadmap/december-index.txt#L134) · [D15.3](roadmap/december-index.txt#L136) · [D15.6](roadmap/december-index.txt#L139) · [D16.1](roadmap/december-index.txt#L141) · [D16.2](roadmap/december-index.txt#L142) · [D16.4](roadmap/december-index.txt#L144) · [D16.5](roadmap/december-index.txt#L145) · [D16.6](roadmap/december-index.txt#L146) — Test earned credits, specialist limits and exclusions. Compare the same play with an active, absent, exhausted and countered trait. Check logs and prevent repeat rewards after reload.
- [ ] **Weekly development** · L1945-1950 · [D14.2](roadmap/december-index.txt#L128) · [D14.4](roadmap/december-index.txt#L130) · [D17.2](roadmap/december-index.txt#L149) · [D17.4](roadmap/december-index.txt#L151) · [D17.6](roadmap/december-index.txt#L153) — Compare a starter, reserve prospect, injured veteran and late bloomer. Reconcile weekly changes before and after a midweek reload and prevent duplicate growth in summer.
- [ ] **Live simulation** · L1951-1956 · [D40.1](roadmap/december-index.txt#L309) · [D40.2](roadmap/december-index.txt#L310) · [D40.5](roadmap/december-index.txt#L313) · [D42.1](roadmap/december-index.txt#L323) · [D42.3](roadmap/december-index.txt#L325) — At 68 minutes with a one-goal lead, invalidate a queued substitution and pause for a replacement. Reconcile events and statistics across simulation speeds. Stop on dismissal or loss of the manager job as specified.
- [ ] **Promises and league history** · L1957-1962 · [D66.1](roadmap/december-index.txt#L491) · [D22.1](roadmap/december-index.txt#L183) · [D22.2](roadmap/december-index.txt#L184) · [D45.1](roadmap/december-index.txt#L344) — Follow a three-start promise over five eligible matches through a loan, cup meeting and future interview. Switching competitions must preserve previous scores. Include all eligible award candidates.
- [ ] **Life and career transitions** · L1963-1972 · [D17.1](roadmap/december-index.txt#L148) · [D65.1](roadmap/december-index.txt#L484) · [D69.1](roadmap/december-index.txt#L512) · [D70.1](roadmap/december-index.txt#L519) · [D71.1](roadmap/december-index.txt#L526) — Compare commitments over a four-block week. Use both map and list to revisit a location. Track a youth clinic through staffing, operations and closure. Check that history and relationships survive retirement.
- [ ] **Short game rules** · L1973-1982 · [D72.4](roadmap/december-index.txt#L536) · [D72.5](roadmap/december-index.txt#L537) · [D73.1](roadmap/december-index.txt#L540) · [D73.5](roadmap/december-index.txt#L544) · [D74.3](roadmap/december-index.txt#L549) · [D74.4](roadmap/december-index.txt#L550) · [D77.1](roadmap/december-index.txt#L568) — Verify pool and reroll limits, supporting evidence for Bingo, spelling variants, name ambiguity, a stable daily frequency table, local reset time and spoiler-free sharing.
- [ ] **Replay and release checks** · L1983-1999 · [D01.1](roadmap/december-index.txt#L37) · [D46.1](roadmap/december-index.txt#L351) · [D84.4](roadmap/december-index.txt#L620) · [X118.5](roadmap/december-index.txt#L1798) · [X118.7](roadmap/december-index.txt#L1800) — Test the first 30 seconds, ten minutes and one, five, 25 and 100 seasons. Measure growth, turnover, fairness, load time and history size. Keep the seed, fixture, route, visible change, consequence, automation, layouts, save version and remaining risk for each action.
- [ ] **Reference notes and catalog scope** · L2000-2020 — Keep original action numbers and record which sports and modes support each behavior. Keep research references separate from evidence of working features.
- [ ] **Detailed register cases** · L2829-2835 — For each applicable check include valid and invalid input, cancel, retry and reload.
- [ ] **Coverage and sources** · L4394-4420 — Track editions, platforms, modes and screens. Include help, practice, pause, offseason, retirement and connection loss. Preserve original IDs and distinguish open research from verified consequences.

## August checks

Keep older criteria open until their behavior has been verified. An August requirement without a December action ID has its own check. Historical assessments are available from the August index. Each referenced range includes the original wording.

- [ ] [0 · Executive directive and non-negotiable principles](MASTER-BUILD-SPEC-2026-08.md#L8-L40)
  - [ ] [L10-16](MASTER-BUILD-SPEC-2026-08.md#L10-L16) · August requirement — Preserve the August context for product, architecture, roadmap and acceptance checks. Build the connected sports platform in layers, prioritizing accuracy and durable foundations.
  - [ ] [L18-23](MASTER-BUILD-SPEC-2026-08.md#L18-L23) · August requirement — Protect working features, inspect code, routes, data, components, styles, APIs, simulations, tests and deployment before redesign. Reuse shared systems.
  - [ ] [L24-27](MASTER-BUILD-SPEC-2026-08.md#L24-L27) · X004.6 / X116.1 — Verify facts, version competition rules and check each game’s goal, rules, scoring, help, reporting and results.
  - [ ] [L28-29](MASTER-BUILD-SPEC-2026-08.md#L28-L29) · X012.1 / X012.7 — Check long-session persistence and account sync when available. Tie movement, timing, input and animation to real outcomes.
  - [ ] [L30-33](MASTER-BUILD-SPEC-2026-08.md#L30-L33) · X115.1 / X115.5 — Use non-cash rewards, family-safe moderation, privacy and ad defaults, useful pages and original implementation and branding.
  - [ ] [L34-37](MASTER-BUILD-SPEC-2026-08.md#L34-L37) · August requirement — Keep uncertain data out of verified results, require acceptance checks, support short and long sessions and maintain a connected experience.
- [ ] [1 · Product vision and layers](MASTER-BUILD-SPEC-2026-08.md#L41-L77)
  - [ ] [L43-50](MASTER-BUILD-SPEC-2026-08.md#L43-L50) · D02.2 — Support sports knowledge, competition, careers, teams, arcade play and identity. Test understanding within ten seconds and quick completion within five minutes.
  - [ ] [L52-57](MASTER-BUILD-SPEC-2026-08.md#L52-L57) · X109.4 / X108.2 — Retain grids, Connections, Higher or Lower, Career Path and missing-player lineups as entry examples.
  - [ ] [L58-62](MASTER-BUILD-SPEC-2026-08.md#L58-L62) · X107.8 / X108.1 — Retain Rarity, Stat Line, Guess the Player, Alphabet Sprint and Clue Auction for short sessions.
  - [ ] [L64-65](MASTER-BUILD-SPEC-2026-08.md#L64-L65) · D77.1 / D77.6 / D75.6 — Include daily games, streaks, standings, challenges, sharing, recurring competitions and daily score limits.
  - [ ] [L67-68](MASTER-BUILD-SPEC-2026-08.md#L67-L68) · D01.1 — Retain persistent career, dynasty, front office, club, idle, conquest, card and draft games.
  - [ ] [L70-71](MASTER-BUILD-SPEC-2026-08.md#L70-L71) · D79.2 / D79.4 — Preserve profiles, avatars, safe generated names, platform and sport ratings, honours, career and dynasty history, records, friends and rivalries.
  - [ ] [L73-74](MASTER-BUILD-SPEC-2026-08.md#L73-L74) · August requirement — Include live ticker, upcoming games, live and final scores, results, contextual news, team pages and sport hubs.
- [ ] [2 · Product north star](MASTER-BUILD-SPEC-2026-08.md#L78-L108)
  - [ ] [L80-86](MASTER-BUILD-SPEC-2026-08.md#L80-L86) · August requirement — Assess whether players experience an ongoing sports identity across the catalogue.
  - [ ] [L88-94](MASTER-BUILD-SPEC-2026-08.md#L88-L94) · D77.1 / D77.6 / D80.5 — Support daily play, scores, profile creation, XP, streaks and friend challenges.
  - [ ] [L95-100](MASTER-BUILD-SPEC-2026-08.md#L95-L100) · D76.1 / X080.8 — Include careers, management, drafting, collecting cards, territory play and tournaments in the longer journey.
  - [ ] [L101-105](MASTER-BUILD-SPEC-2026-08.md#L101-L105) · D01.1 / D01.5 — Retain long worlds, compare histories across users and surface what changed on return.
- [ ] [3 · Current-product baseline and owner pain points](MASTER-BUILD-SPEC-2026-08.md#L109-L165)
  - [ ] [L111-115](MASTER-BUILD-SPEC-2026-08.md#L111-L115) · August requirement — Preserve the live catalogue, owner feedback and shared baseline covering the ticker, moderation, profiles, simulations, interactive games, conquest, drafts, data and indexing.
  - [ ] [L116-120](MASTER-BUILD-SPEC-2026-08.md#L116-L120) · August requirement — Verify current and upcoming ticker events, profile accuracy, safe generated leaderboard names, homepage headline length and poll engagement.
  - [ ] [L121-126](MASTER-BUILD-SPEC-2026-08.md#L121-L126) · X013.3 / D81.1 / D81.5 / D27.1 — Cover Club Manager leagues, teams and eras, animated creation, custom membership, sandbox controls, coaching hires and stakeholder attitudes.
  - [ ] [L127-133](MASTER-BUILD-SPEC-2026-08.md#L127-L133) · D34.6 / D28.5 / D28.3 / X029.4 — Connect contract talks, finances, facilities, XP and skill trees, media, dressing-room relationships and academy scouting.
  - [ ] [L134-140](MASTER-BUILD-SPEC-2026-08.md#L134-L140) · D23.3 / D40.3 / D43.1 / D43.2 — Check flags, squad controls, tactics, position training, match visuals and outcomes, tables, brackets, era formats, substitutions and player management.
  - [ ] [L141-145](MASTER-BUILD-SPEC-2026-08.md#L141-L145) · D31.1 / X052.3 / D68.1 — Expand front offices, college atmosphere, NIL and recruiting, draft presentation, career life and meaningful animation.
  - [ ] [L146-149](MASTER-BUILD-SPEC-2026-08.md#L146-L149) · D23.1 — Reassess simplistic games, Rebuild, Stadium Tycoon and Wonderkid Factory. Test position rules.
  - [ ] [L150-154](MASTER-BUILD-SPEC-2026-08.md#L150-L154) · X107.8 / D76.1 — Check puzzle supply, Rarity answer leakage, Sign the Player auctions, Fantasy Draft and Player Stock Market.
  - [ ] [L155-158](MASTER-BUILD-SPEC-2026-08.md#L155-L158) · D76.1 — Extend Conquest including the five major soccer leagues, shared drafts and packs and keyboard, pointer and touch play.
  - [ ] [L159-162](MASTER-BUILD-SPEC-2026-08.md#L159-L162) · August requirement — Retain indexing of useful pages, ad readiness, one footer and a pipeline of new game concepts.
- [ ] [4 · Development strategy: reusable engines](MASTER-BUILD-SPEC-2026-08.md#L166-L203)
  - [ ] [L168-176](MASTER-BUILD-SPEC-2026-08.md#L168-L176) · X013.3 / D79.6 — Reuse account, profile, username, avatar, achievement, experience and leaderboard services.
  - [ ] [L177-183](MASTER-BUILD-SPEC-2026-08.md#L177-L183) · D77.1 / X113.7 — Share daily and puzzle logic, current and historical data, competitions, simulation and live feeds.
  - [ ] [L184-188](MASTER-BUILD-SPEC-2026-08.md#L184-L188) · D34.6 / D28.5 — Reuse transfer and contract handling, staff and relationship logic, finances, careers and management.
  - [ ] [L189-193](MASTER-BUILD-SPEC-2026-08.md#L189-L193) · D76.1 / X080.8 — Keep draft, card, pack, territory, arcade, news and event logic reusable across games.
  - [ ] [L194-200](MASTER-BUILD-SPEC-2026-08.md#L194-L200) · X116.1 / X012.7 — Share moderation, reports, cloud saves, analytics, metadata and ad guardrails. Prefer sport configuration to duplicated logic.
- [ ] [5 · Repository-first execution rule](MASTER-BUILD-SPEC-2026-08.md#L204-L250)
  - [ ] [L206-217](MASTER-BUILD-SPEC-2026-08.md#L206-L217) · August requirement — Inventory package manager, framework, folders, navigation, API routes, schema, authentication, Supabase and fetching.
  - [ ] [L218-224](MASTER-BUILD-SPEC-2026-08.md#L218-L224) · August requirement — Inspect games, common layout, header, footer, ticker, analytics, ads and search components.
  - [ ] [L225-230](MASTER-BUILD-SPEC-2026-08.md#L225-L230) · August requirement — Review styles, tests, build and deployment configuration, environment settings and data imports.
  - [ ] [L232-237](MASTER-BUILD-SPEC-2026-08.md#L232-L237) · August requirement — Locate repeated logic, dead routes, unused or inconsistent components and private copies of shared game data.
  - [ ] [L238-242](MASTER-BUILD-SPEC-2026-08.md#L238-L242) · August requirement — Identify browser-only saves, fixed competition rules or rosters, missing indexes and slow pages.
  - [ ] [L244-247](MASTER-BUILD-SPEC-2026-08.md#L244-L247) · August requirement — Map refactors before removing anything. Mark planned game rework, deprecation or removal in the central registry and preserve existing games during review.
- [ ] [6 · Shared data model (player, team, league, season, competition)](MASTER-BUILD-SPEC-2026-08.md#L251-L359)
  - [ ] [L253-264](MASTER-BUILD-SPEC-2026-08.md#L253-L264) · X113.4 — Normalize player records with a stable ID, canonical and display names, birth date, nationality, region and valid additional nationalities.
  - [ ] [L265-274](MASTER-BUILD-SPEC-2026-08.md#L265-L274) · X005.2 / D73.3 — Retain preferred foot where relevant, primary and secondary roles, sport, current and historical teams, activity, career dates and seasons.
  - [ ] [L275-279](MASTER-BUILD-SPEC-2026-08.md#L275-L279) · D12.4 / D34.6 — Retain ratings, potential, market value, applicable wages and available past valuations.
  - [ ] [L280-284](MASTER-BUILD-SPEC-2026-08.md#L280-L284) · X004.6 / D73.2 / D73.3 — Keep avatar or image references, game eligibility, aliases, provenance and last verification time with the player.
  - [ ] [L286-294](MASTER-BUILD-SPEC-2026-08.md#L286-L294) · August requirement — Identify teams by ID, canonical and display names, sport, league ID and country.
  - [ ] [L295-301](MASTER-BUILD-SPEC-2026-08.md#L295-L301) · D44.4 — Keep team region, city, stadium, colors, crest, founding date and previous names.
  - [ ] [L302-308](MASTER-BUILD-SPEC-2026-08.md#L302-L308) · D44.4 / X113.7 — Preserve past leagues and rosters, reputation, finances, ownership, facilities and data provenance.
  - [ ] [L310-319](MASTER-BUILD-SPEC-2026-08.md#L310-L319) · August requirement — Keep a stable league ID, sport, country, region, current and historical names and each season’s member clubs.
  - [ ] [L320-324](MASTER-BUILD-SPEC-2026-08.md#L320-L324) · D43.2 / D43.3 / D43.4 / X032.2 — Store season-specific competition, schedule, promotion, relegation, playoff and tiebreak rules.
  - [ ] [L326-333](MASTER-BUILD-SPEC-2026-08.md#L326-L333) · D03.1 / X112.8 — Record season ID, start and end dates, era and applicable rules.
  - [ ] [L334-337](MASTER-BUILD-SPEC-2026-08.md#L334-L337) · X113.7 / D03.1 — Connect each season to its competitions, member teams and snapshots of rosters and managers.
  - [ ] [L339-347](MASTER-BUILD-SPEC-2026-08.md#L339-L347) · X032.2 — Identify a competition by ID, type, sport, season, participants and format.
  - [ ] [L348-354](MASTER-BUILD-SPEC-2026-08.md#L348-L354) · D43.1 / D43.2 / D43.5 — Keep qualification, seeds, draw rules, schedule, tables, tiebreaks and knockout bracket together.
  - [ ] [L355-356](MASTER-BUILD-SPEC-2026-08.md#L355-L356) · D43.5 / X032.2 — Version historical rules and cross-competition qualification or transfers.
- [ ] [7 · Data quality system](MASTER-BUILD-SPEC-2026-08.md#L360-L404)
  - [ ] [L362-372](MASTER-BUILD-SPEC-2026-08.md#L362-L372) · August requirement — Treat sports data errors as critical. Retain a source, independent verification status and High, Medium or Low confidence for each fact.
  - [ ] [L374-381](MASTER-BUILD-SPEC-2026-08.md#L374-L381) · August requirement — Record the last verification time and conflicting sources. Restrict high-confidence play to verified facts unless the game explicitly allows approximation.
  - [ ] [L383-389](MASTER-BUILD-SPEC-2026-08.md#L383-L389) · August requirement — Check for zero and future ages, missing teams, impossible positions, duplicate IDs and possible duplicate names. Preserve distinct namesakes.
  - [ ] [L390-393](MASTER-BUILD-SPEC-2026-08.md#L390-L393) · August requirement — Check league and team alignment, active and retired pools, historical era and impossible goalkeeper or midfield assignments.
  - [ ] [L394-401](MASTER-BUILD-SPEC-2026-08.md#L394-L401) · August requirement — Before every data release, reject negative market values and salaries, impossible statistics, duplicate competition entries and missing countries or flags.
- [ ] [8 · Country and region display](MASTER-BUILD-SPEC-2026-08.md#L405-L418)
  - [ ] [L407-410](MASTER-BUILD-SPEC-2026-08.md#L407-L410) · August requirement — Show appropriate national flags alongside country identification, including soccer.
  - [ ] [L411-413](MASTER-BUILD-SPEC-2026-08.md#L411-L413) · D29.1 / X029.1 — Group academy countries by region or continent. Support separate country and region filters.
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
  - [ ] [L509-516](MASTER-BUILD-SPEC-2026-08.md#L509-L516) · X116.1 — Follow the content with game controls, help, reporting, related games and safe ad space. Render exactly one shared footer on game routes.
  - [ ] [L518-528](MASTER-BUILD-SPEC-2026-08.md#L518-L528) · August requirement — Share the app shell, header, ticker, breadcrumbs, content container, global footer, ad slot, report button, help button and profile menu.
- [ ] [11 · Home page](MASTER-BUILD-SPEC-2026-08.md#L532-L573)
  - [ ] [L534-539](MASTER-BUILD-SPEC-2026-08.md#L534-L539) · D77.1 — Give today’s recommendations a clear priority over the full catalogue.
  - [ ] [L541-542](MASTER-BUILD-SPEC-2026-08.md#L541-L542) · D01.1 / D01.3 — Offer a direct return to unfinished games and long saves with the correct slot.
  - [ ] [L544-548](MASTER-BUILD-SPEC-2026-08.md#L544-L548) · August requirement — Retain distinct destinations for live sports and events, challenges and multiplayer.
  - [ ] [L550-557](MASTER-BUILD-SPEC-2026-08.md#L550-L557) · X002.4 — Keep careers and dynasties, popular flagship games and recent releases easy to find. Review placement against the current Home design.
  - [ ] [L559-560](MASTER-BUILD-SPEC-2026-08.md#L559-L560) · D02.1 / D05.5 — Let a player reach sports and their hubs. Keep their list, focus and scroll position on return.
  - [ ] [L562-563](MASTER-BUILD-SPEC-2026-08.md#L562-L563) · D77.6 / D79.6 — Provide a concise profile summary with streak, Ball IQ, rank and achievements.
  - [ ] [L565-570](MASTER-BUILD-SPEC-2026-08.md#L565-L570) · August requirement — Keep the headline short. Retain the free games example in the source and place legal disclosures in their footer or legal destination.
- [ ] [12 · User identity system (usernames)](MASTER-BUILD-SPEC-2026-08.md#L574-L608)
  - [ ] [L576-584](MASTER-BUILD-SPEC-2026-08.md#L576-L584) · August requirement — Generate a random safe username for each new account. Retain the four example name patterns in the source.
  - [ ] [L586-592](MASTER-BUILD-SPEC-2026-08.md#L586-L592) · August requirement — Check collisions deterministically. Reject offensive combinations, impersonation of protected figures, sexual or violent language and slurs, even from safe dictionary fragments.
  - [ ] [L594-600](MASTER-BUILD-SPEC-2026-08.md#L594-L600) · August requirement — Offer later customization with profanity, slur, impersonation, reserved-name and duplicate checks.
  - [ ] [L602-605](MASTER-BUILD-SPEC-2026-08.md#L602-L605) · X115.5 / X115.8 — Temporarily hide a reported unacceptable name, assign a safe replacement and notify the player.
- [ ] [13 · Profile system](MASTER-BUILD-SPEC-2026-08.md#L609-L669)
  - [ ] [L611-619](MASTER-BUILD-SPEC-2026-08.md#L611-L619) · X001.4 — Show the avatar, username, level, Ball IQ, favorite sports and title or badge in the profile header.
  - [ ] [L621-625](MASTER-BUILD-SPEC-2026-08.md#L621-L625) · D77.6 — Show the current streak, played-today status, world rank and daily score.
  - [ ] [L627-634](MASTER-BUILD-SPEC-2026-08.md#L627-L634) · August requirement — Calculate lifetime plays, wins, XP, best score, best finish, most-played game and favorite sport from saved records.
  - [ ] [L636-644](MASTER-BUILD-SPEC-2026-08.md#L636-L644) · D79.6 — List recent games with result, score, time and date. Show badges and the trophy cabinet.
  - [ ] [L646-655](MASTER-BUILD-SPEC-2026-08.md#L646-L655) · X003.6 — Show active and retired player careers, career records, current manager saves, championships, manager level and front-office history.
  - [ ] [L657-664](MASTER-BUILD-SPEC-2026-08.md#L657-L664) · D45.5 — Show Conquest territories and best campaign alongside social access to friends, rivals and challenges.
  - [ ] [L666](MASTER-BUILD-SPEC-2026-08.md#L666) · D77.6 — Derive every profile value from authoritative records and share the same streak across pages.
- [ ] [14 · Ball IQ](MASTER-BUILD-SPEC-2026-08.md#L670-L695)
  - [ ] [L672-680](MASTER-BUILD-SPEC-2026-08.md#L672-L680) · August requirement — Use Ball IQ for global knowledge. Keep game scores, XP, normalized skill and global IQ separate. Check that long simulations cannot drown out quick trivia.
  - [ ] [L682-692](MASTER-BUILD-SPEC-2026-08.md#L682-L692) · August requirement — Assess soccer, NBA, NFL, MLB, NHL, WNBA, college and general sports IQ from validated performance in appropriate games.
- [ ] [15 · Streak system](MASTER-BUILD-SPEC-2026-08.md#L696-L722)
  - [ ] [L698-704](MASTER-BUILD-SPEC-2026-08.md#L698-L704) · D77.6 — Use one streak calculation with a defined time zone and cutoff. Cover late scores, missed days and time zone changes.
  - [ ] [L705-706](MASTER-BUILD-SPEC-2026-08.md#L705-L706) · D77.6 — Prevent duplicate streak credit on refresh and preserve progress during account migration.
  - [ ] [L708-711](MASTER-BUILD-SPEC-2026-08.md#L708-L711) · D77.6 — Show current, longest and historical streaks.
  - [ ] [L713-719](MASTER-BUILD-SPEC-2026-08.md#L713-L719) · D77.6 / X012.8 — Test both sides of midnight, daylight saving, multiple tabs, offline reconnection and duplicate submissions.
- [ ] [16 · Achievement system](MASTER-BUILD-SPEC-2026-08.md#L723-L759)
  - [ ] [L725-733](MASTER-BUILD-SPEC-2026-08.md#L725-L733) · D79.6 / D77.6 — Make reusable achievements for the first play and win, 7-, 30- and 100-day streaks and 1,000 games.
  - [ ] [L734-741](MASTER-BUILD-SPEC-2026-08.md#L734-L741) · D79.2 — Check rare answers, first in a game, first in a sport, world top 100, first and third championships, Hall of Fame and a dynasty championship.
  - [ ] [L742-745](MASTER-BUILD-SPEC-2026-08.md#L742-L745) · D79.6 — Check all soccer dailies, ten sports, beating the boss and a perfect game.
  - [ ] [L747-756](MASTER-BUILD-SPEC-2026-08.md#L747-L756) · D79.6 — Record each achievement’s ID, title, description, icon, trigger, XP, rarity, visibility and unlock date.
- [ ] [17 · Global game contract](MASTER-BUILD-SPEC-2026-08.md#L760-L799)
  - [ ] [L762-770](MASTER-BUILD-SPEC-2026-08.md#L762-L770) · D77.1 / D77.3 — Require a unique game ID, name, sports, category, difficulty, daily support and unlimited support where applicable.
  - [ ] [L771-774](MASTER-BUILD-SPEC-2026-08.md#L771-L774) · August requirement — Check instructions, scoring rules, results and leaderboard credit in every game.
  - [ ] [L775-776](MASTER-BUILD-SPEC-2026-08.md#L775-L776) · X116.1 — Reach report submission from every game and verify the analytics events independently.
  - [ ] [L777-781](MASTER-BUILD-SPEC-2026-08.md#L777-L781) · X011.1 — Test a mobile layout, applicable keyboard controls, loading, failure recovery and restart.
  - [ ] [L782-784](MASTER-BUILD-SPEC-2026-08.md#L782-L784) · August requirement — Verify result sharing, related games and search metadata on every route.
  - [ ] [L786-789](MASTER-BUILD-SPEC-2026-08.md#L786-L789) · August requirement — Expose compatible startGame, submitAction and finishGame functions across games.
  - [ ] [L790-796](MASTER-BUILD-SPEC-2026-08.md#L790-L796) · August requirement — Use the same contract for calculateScore, validateResult, recordResult, getShareText and getGameStats.
- [ ] [18 · Game help / question mark system](MASTER-BUILD-SPEC-2026-08.md#L800-L816)
  - [ ] [L802-807](MASTER-BUILD-SPEC-2026-08.md#L802-L807) · D73.1 — Open How to Play from a consistent question mark. Explain the objective, controls and scoring.
  - [ ] [L808-813](MASTER-BUILD-SPEC-2026-08.md#L808-L813) · D77.1 / D77.3 — Give examples, daily and unlimited differences, accessibility instructions and special rules. Test Rarity, Auction, Bingo and Draft with new players.
- [ ] [19 · Report issue system](MASTER-BUILD-SPEC-2026-08.md#L817-L865)
  - [ ] [L819](MASTER-BUILD-SPEC-2026-08.md#L819) · X116.1 — Open and submit a report from every game, including direct routes and error screens.
  - [ ] [L821-836](MASTER-BUILD-SPEC-2026-08.md#L821-L836) · X116.3 — Keep all fifteen report reasons, including difficulty, historical data and feature suggestions.
  - [ ] [L838](MASTER-BUILD-SPEC-2026-08.md#L838) · X116.4 — The current form requires a description. Review optional text for reports whose attached data can reproduce an issue.
  - [ ] [L840-849](MASTER-BUILD-SPEC-2026-08.md#L840-L849) · X116.1 / X116.2 — Respect the diagnostic choice, use anonymous context and keep game-specific identifiers separate from account identity.
  - [ ] [L851-855](MASTER-BUILD-SPEC-2026-08.md#L851-L855) · X116.5 — Combine game, status and priority filters. See August 123 for all values.
  - [ ] [L856-859](MASTER-BUILD-SPEC-2026-08.md#L856-L859) · X116.7 / X116.8 — Preserve assignment, comments, verification and fix reference. A fix reference alone cannot prove which build was tested.
  - [ ] [L860](MASTER-BUILD-SPEC-2026-08.md#L860) · X116.3 — Break down reports by reason and game. Retain broader dashboard requirements in August D142–D145.
  - [ ] [L862](MASTER-BUILD-SPEC-2026-08.md#L862) · X116.1 / X116.2 / X116.4 — Verify durable storage before displaying success. Exercise relay failure and direct fallback.
- [ ] [20 · Analytics](MASTER-BUILD-SPEC-2026-08.md#L866-L900)
  - [ ] [L868-876](MASTER-BUILD-SPEC-2026-08.md#L868-L876) · X107.3 — Check analytics for start, first action, hint, failed attempt, completion, score, abandonment and share.
  - [ ] [L877-883](MASTER-BUILD-SPEC-2026-08.md#L877-L883) · X116.1 — Check account creation, login, return, save, load and report events. Count ad views only where technically and legally appropriate.
  - [ ] [L884-887](MASTER-BUILD-SPEC-2026-08.md#L884-L887) · D82.1 / D79.6 — Verify multiplayer invitations, accepted challenges, achievements and level increases.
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
  - [ ] [L997-1003](MASTER-BUILD-SPEC-2026-08.md#L997-L1003) · X082.1 / X083.7 — Review cosmetic and virtual packs, mystery lockers, non-cash wheels, achievement chests and draft reveals as reward formats.
  - [ ] [L1005-1008](MASTER-BUILD-SPEC-2026-08.md#L1005-L1008) · August requirement — Forbid deposits, withdrawals, cash wagering and points mechanics that closely imitate real-money gambling.
- [ ] [25 · Club Manager 2.0 flagship pillars](MASTER-BUILD-SPEC-2026-08.md#L1012-L1041)
  - [ ] [L1014-1016](MASTER-BUILD-SPEC-2026-08.md#L1014-L1016) · August requirement — Use Club Manager as the management reference. Check depth, correctness, realism and presentation in playable seasons.
  - [ ] [L1018-1026](MASTER-BUILD-SPEC-2026-08.md#L1018-L1026) · August requirement — Cover club operations, manager, staff, squad, transfers, contracts, tactics and matches in one continuing save.
  - [ ] [L1027-1033](MASTER-BUILD-SPEC-2026-08.md#L1027-L1033) · August requirement — Carry board, fan, finance, facilities, academy, scouting and media decisions into subsequent matches and seasons.
  - [ ] [L1034-1038](MASTER-BUILD-SPEC-2026-08.md#L1034-L1038) · August requirement — Exercise domestic and international management, career progression, historical rules and the wider simulated world.
- [ ] [26 · Club Manager save setup](MASTER-BUILD-SPEC-2026-08.md#L1042-L1084)
  - [ ] [L1044-1045](MASTER-BUILD-SPEC-2026-08.md#L1044-L1045) · D03.1 — Pick the starting season. Keep its teams and rules in that save after other seasons are opened.
  - [ ] [L1046](MASTER-BUILD-SPEC-2026-08.md#L1046) · D03.2 — Choose a club and carry the selection through job confirmation, including clubs in edited leagues.
  - [ ] [L1047-1050](MASTER-BUILD-SPEC-2026-08.md#L1047-L1050) · August requirement — Keep manager selection, nationality, preferred foot and style separate from the settings for a created athlete.
  - [ ] [L1051](MASTER-BUILD-SPEC-2026-08.md#L1051) · August requirement — Use the selected currency on contracts, transfers, finances and historical summaries.
  - [ ] [L1052-1053](MASTER-BUILD-SPEC-2026-08.md#L1052-L1053) · D03.3 — Set and preview transfer realism and negotiation difficulty independently.
  - [ ] [L1054-1055](MASTER-BUILD-SPEC-2026-08.md#L1054-L1055) · D03.3 — Distinguish board strictness from supporter expectations when presenting job difficulty.
  - [ ] [L1056-1058](MASTER-BUILD-SPEC-2026-08.md#L1056-L1058) · D03.3 — Keep individual choices for injury severity, financial difficulty and academy difficulty.
  - [ ] [L1059](MASTER-BUILD-SPEC-2026-08.md#L1059) · August requirement — Preserve the youth generation setting across seasons and different jobs.
  - [ ] [L1060](MASTER-BUILD-SPEC-2026-08.md#L1060) · D03.2 — A manager can opt out of international job offers. Retain the choice after a move.
  - [ ] [L1061](MASTER-BUILD-SPEC-2026-08.md#L1061) · August requirement — Offer god mode separately and keep its rules clear on loading and sharing.
  - [ ] [L1062](MASTER-BUILD-SPEC-2026-08.md#L1062) · X113.7 — Let the manager choose custom rosters. Preserve their versions after reload and future data updates.
  - [ ] [L1063](MASTER-BUILD-SPEC-2026-08.md#L1063) · August requirement — Keep a transfer-free mode distinct from strict negotiations. Check both user and simulated clubs.
  - [ ] [L1064-1068](MASTER-BUILD-SPEC-2026-08.md#L1064-L1068) · August requirement — Offer real and fictional managers. Derive a real manager’s attributes from the selected profile and era.
  - [ ] [L1070-1076](MASTER-BUILD-SPEC-2026-08.md#L1070-L1076) · August requirement — A created manager retains face, skin, hair, facial hair and clothes. Verify the same look on every screen.
  - [ ] [L1077-1081](MASTER-BUILD-SPEC-2026-08.md#L1077-L1081) · August requirement — Retain nationality, age, tactical style, personality and skill distribution on a created manager. Verify their effects.
- [ ] [27 · Club Manager manager attributes](MASTER-BUILD-SPEC-2026-08.md#L1085-L1108)
  - [ ] [L1087-1092](MASTER-BUILD-SPEC-2026-08.md#L1087-L1092) · D25.5 — Distinguish tactical IQ, attacking and defensive coaching, player development and youth development.
  - [ ] [L1093-1098](MASTER-BUILD-SPEC-2026-08.md#L1093-L1098) · D25.5 — Test separate decisions affected by scouting, negotiation, man management, motivation, media handling and adaptability.
  - [ ] [L1099-1105](MASTER-BUILD-SPEC-2026-08.md#L1099-L1105) · D25.5 — Keep discipline, recruitment, finance, medical awareness and reputation distinct. Use a clear scale such as 0 to 100 for all manager attributes.
- [ ] [28 · Manager XP / skill tree](MASTER-BUILD-SPEC-2026-08.md#L1109-L1136)
  - [ ] [L1111-1116](MASTER-BUILD-SPEC-2026-08.md#L1111-L1116) · D25.5 / D27.1 / X029.6 — Award manager experience for wins, trophies, met objectives, player gains and youth promotions.
  - [ ] [L1117-1122](MASTER-BUILD-SPEC-2026-08.md#L1117-L1122) · D25.5 — Reward financial results, successful deals, derbies, European success, rebuilding and exceeding expectations.
  - [ ] [L1124-1131](MASTER-BUILD-SPEC-2026-08.md#L1124-L1131) · D25.5 — Retain all seven skill paths covering tactics, recruitment, negotiation, youth, man management, finance and media.
  - [ ] [L1133](MASTER-BUILD-SPEC-2026-08.md#L1133) · D25.5 — Compare the same situation before and after spending each skill point. Identify its gameplay effect.
- [ ] [29 · Club Manager staff](MASTER-BUILD-SPEC-2026-08.md#L1137-L1174)
  - [ ] [L1139-1145](MASTER-BUILD-SPEC-2026-08.md#L1139-L1145) · D25.4 / D26.2 — Support an assistant manager and coaches for attack, defence, goalkeeping, fitness and set pieces.
  - [ ] [L1146-1152](MASTER-BUILD-SPEC-2026-08.md#L1146-L1152) · D26.1 / D26.2 — Recruit a lead scout, youth scout, academy director, analyst, medical director, physiotherapist and sports scientist.
  - [ ] [L1154-1159](MASTER-BUILD-SPEC-2026-08.md#L1154-L1159) · D26.1 / D26.3 / D26.6 — Check each candidate’s attributes, salary, age, potential and personality.
  - [ ] [L1160-1163](MASTER-BUILD-SPEC-2026-08.md#L1160-L1163) · D26.1 / D26.6 — Track loyalty, contract term, reputation and the relationship with the manager across seasons.
  - [ ] [L1165-1169](MASTER-BUILD-SPEC-2026-08.md#L1165-L1169) · D26.5 — Handle competing offers, departures, extensions and counteroffers. Keep staff roles and commitments current after each decision.
  - [ ] [L1170-1171](MASTER-BUILD-SPEC-2026-08.md#L1170-L1171) · D26.4 / D26.5 — Support promotions and dismissal. Check which position becomes vacant and who takes over its duties.
- [ ] [30 · Club Manager board objectives](MASTER-BUILD-SPEC-2026-08.md#L1175-L1209)
  - [ ] [L1177-1182](MASTER-BUILD-SPEC-2026-08.md#L1177-L1182) · D27.1 — Track league finish, cup progress and continental performance independently.
  - [ ] [L1183-1185](MASTER-BUILD-SPEC-2026-08.md#L1183-L1185) · D27.1 / X029.6 — Measure squad age, nationality targets and youth minutes separately.
  - [ ] [L1186-1192](MASTER-BUILD-SPEC-2026-08.md#L1186-L1192) · D27.1 — Distinguish transfer profit, elite signings, potential targets, financial balance, wage control, sponsorship and brand growth.
  - [ ] [L1194-1198](MASTER-BUILD-SPEC-2026-08.md#L1194-L1198) · D03.3 / D27.1 — Show the four objective ratings Good, Neutral, Difficult and Severe.
  - [ ] [L1200-1203](MASTER-BUILD-SPEC-2026-08.md#L1200-L1203) · D27.1 / D27.2 — Test three signings aged 25 or younger, two at 90 or higher potential, and recruitment from Spain. Confirm who counts.
  - [ ] [L1204-1206](MASTER-BUILD-SPEC-2026-08.md#L1204-L1206) · D27.1 / D27.2 — Test an 8% wage cut, the Champions League quarterfinal and a single sale of at least €50 million at their exact thresholds.
- [ ] [31 · Fan / board / player sentiment](MASTER-BUILD-SPEC-2026-08.md#L1210-L1230)
  - [ ] [L1212-1217](MASTER-BUILD-SPEC-2026-08.md#L1212-L1217) · D27.4 — Separate board confidence, fan approval, player morale, staff morale and ownership confidence.
  - [ ] [L1219-1227](MASTER-BUILD-SPEC-2026-08.md#L1219-L1227) · D27.4 / D45.6 — Explain competing reactions. In the veteran sale example the board gains 20, fans lose 30 and players lose 10. Keep the numbers as a scenario.
- [ ] [32 · Finance system](MASTER-BUILD-SPEC-2026-08.md#L1231-L1268)
  - [ ] [L1233-1239](MASTER-BUILD-SPEC-2026-08.md#L1233-L1239) · D28.5 — Project daily, weekly and monthly revenue for match tickets, season tickets, concessions, merchandise and sponsors.
  - [ ] [L1240-1243](MASTER-BUILD-SPEC-2026-08.md#L1240-L1243) · D28.5 — Account for media rights, prize money, transfer sales and other competition receipts without double counting.
  - [ ] [L1245-1252](MASTER-BUILD-SPEC-2026-08.md#L1245-L1252) · D28.5 — Charge player wages, staff wages, travel, stadium, training, academy and medical expenses.
  - [ ] [L1253-1256](MASTER-BUILD-SPEC-2026-08.md#L1253-L1256) · D28.5 / D34.3 — Retain scouting, bonuses, outstanding transfer installments and facility maintenance on the expense schedule.
  - [ ] [L1258-1265](MASTER-BUILD-SPEC-2026-08.md#L1258-L1265) · D28.5 — Reconcile current and projected cash, monthly burn, annual outlook, wages, transfer gains or losses and sponsorship value.
- [ ] [33 · Ticketing / concessions / sponsors](MASTER-BUILD-SPEC-2026-08.md#L1269-L1290)
  - [ ] [L1271-1274](MASTER-BUILD-SPEC-2026-08.md#L1271-L1274) · D28.1 — Set regular, premium or VIP and season ticket prices independently.
  - [ ] [L1275-1276](MASTER-BUILD-SPEC-2026-08.md#L1275-L1276) · August requirement — Offer separate controls for concessions and merchandise prices.
  - [ ] [L1277-1285](MASTER-BUILD-SPEC-2026-08.md#L1277-L1285) · D28.4 — Compare sponsors by payout, duration, prestige, local to global reach, fan perception and board fit.
  - [ ] [L1287](MASTER-BUILD-SPEC-2026-08.md#L1287) · D28.4 — Use fictional brands for reputational and ethical choices. Avoid attributing fictional misconduct to actual brands.
- [ ] [34 · Facilities](MASTER-BUILD-SPEC-2026-08.md#L1291-L1315)
  - [ ] [L1293-1298](MASTER-BUILD-SPEC-2026-08.md#L1293-L1298) · D28.2 / D28.3 — Keep stadium, training ground, academy, medical and recovery facilities distinct on a scale from 0 to 10.
  - [ ] [L1299-1303](MASTER-BUILD-SPEC-2026-08.md#L1299-L1303) · August requirement — Also track dressing room, recruitment, analytics, scouting and youth facilities separately.
  - [ ] [L1305-1310](MASTER-BUILD-SPEC-2026-08.md#L1305-L1310) · D28.2 / D28.3 / D28.5 — Model cost, upkeep and performance changes for each level. Account for construction time and diminishing returns where relevant.
  - [ ] [L1312](MASTER-BUILD-SPEC-2026-08.md#L1312) · August requirement — Set starting infrastructure by club circumstances, including advanced facilities for major sides and limited provision at smaller clubs.
- [ ] [35 · Transfer engine](MASTER-BUILD-SPEC-2026-08.md#L1316-L1361)
  - [ ] [L1318-1324](MASTER-BUILD-SPEC-2026-08.md#L1318-L1324) · D34.1 — Keep the valuation, user bid, counter, history, club relationship and advisor estimate together through negotiation rounds.
  - [ ] [L1325-1327](MASTER-BUILD-SPEC-2026-08.md#L1325-L1327) · D34.5 / D34.6 — Check player willingness, contract terms and add-ons before completing a deal.
  - [ ] [L1329-1334](MASTER-BUILD-SPEC-2026-08.md#L1329-L1334) · D34.1 / D34.2 / D34.3 / D34.4 / D34.5 / X030.5 — Support fees, installments, sell-on shares, eligible player swaps and add-ons in the club agreement.
  - [ ] [L1335-1336](MASTER-BUILD-SPEC-2026-08.md#L1335-L1336) · X030.4 — Handle buy-back and sell-back rights separately and identify the party entitled to exercise each.
  - [ ] [L1337-1340](MASTER-BUILD-SPEC-2026-08.md#L1337-L1340) · D35.4 / D35.5 — Distinguish a plain loan, a purchase option and a mandatory purchase with an enforceable trigger.
  - [ ] [L1341](MASTER-BUILD-SPEC-2026-08.md#L1341) · D37.3 — Check release terms during negotiations between clubs.
  - [ ] [L1342-1346](MASTER-BUILD-SPEC-2026-08.md#L1342-L1346) · D34.6 / X023.1 / X023.6 — Negotiate salary, signing bonus, length and squad role with the player.
  - [ ] [L1347-1352](MASTER-BUILD-SPEC-2026-08.md#L1347-L1352) · D34.5 / D34.6 / D37.3 / X023.5 — Carry appearance, goal, trophy and loyalty payments, release clause and agent fee into the signed agreement.
  - [ ] [L1354-1358](MASTER-BUILD-SPEC-2026-08.md#L1354-L1358) · D34.1 — A very low offer can cause rejection, damage trust, end talks or stop a club from negotiating again.
- [ ] [36 · Financial advisor](MASTER-BUILD-SPEC-2026-08.md#L1362-L1380)
  - [ ] [L1364-1368](MASTER-BUILD-SPEC-2026-08.md#L1364-L1368) · D34.1 / D28.5 — Give a market range, sensible purchase range, maximum acceptable fee and risk assessment as distinct estimates.
  - [ ] [L1370-1375](MASTER-BUILD-SPEC-2026-08.md#L1370-L1375) · D34.1 — Keep the advisor’s range optional. With a €60 million market value and €120–160 million guidance, allow an €80 million bid.
  - [ ] [L1377](MASTER-BUILD-SPEC-2026-08.md#L1377) · D12.6 / D34.1 — Compare fee estimates under weak and strong scouting. Check accuracy against the underlying valuation.
- [ ] [37 · Scouting](MASTER-BUILD-SPEC-2026-08.md#L1381-L1397)
  - [ ] [L1383-1387](MASTER-BUILD-SPEC-2026-08.md#L1383-L1387) · D29.1 / D29.2 / X029.1 / X029.2 — Separate general accuracy from youth, region and position specializations when assigning scouts.
  - [ ] [L1388-1390](MASTER-BUILD-SPEC-2026-08.md#L1388-L1390) · D12.6 / D14.1 / D14.5 — Evaluate recognition of current ability, potential and personality independently.
  - [ ] [L1392-1394](MASTER-BUILD-SPEC-2026-08.md#L1392-L1394) · D12.6 / D14.5 / D14.6 — Compare reports across repeated assignments. A level 0 scout can be wrong and a level 10 scout retains some uncertainty.
- [ ] [38 · Academy](MASTER-BUILD-SPEC-2026-08.md#L1398-L1418)
  - [ ] [L1400-1408](MASTER-BUILD-SPEC-2026-08.md#L1400-L1408) · D29.1 / D29.2 / X029.1 / X029.2 — Combine country, region, position, age, physical and technical profiles, potential and play style in academy scouting.
  - [ ] [L1410-1415](MASTER-BUILD-SPEC-2026-08.md#L1410-L1415) · D14.1 / D29.4 — Show the current estimate, upside range, personality, development trend and scout confidence together.
- [ ] [39 · Squad page](MASTER-BUILD-SPEC-2026-08.md#L1419-L1446)
  - [ ] [L1421-1423](MASTER-BUILD-SPEC-2026-08.md#L1421-L1423) · X005.6 — Make age and position available in each squad row or card.
  - [ ] [L1424-1425](MASTER-BUILD-SPEC-2026-08.md#L1424-L1425) · D12.1 / D12.4 / D12.6 — Show match OVR next to its base and mark potential as the scouting estimate. Verify the player row and expanded view.
  - [ ] [L1426-1429](MASTER-BUILD-SPEC-2026-08.md#L1426-L1429) · D34.6 / D35.2 — Include the agreed role, wages, contract and morale on each player card.
  - [ ] [L1430](MASTER-BUILD-SPEC-2026-08.md#L1430) · D12.5 — Keep fitness separate from the rolling grade and permanent skill development.
  - [ ] [L1431](MASTER-BUILD-SPEC-2026-08.md#L1431) · X006.4 / X006.6 — Compare season average and up to five rated appearances. Show the sample size when a player has fewer than five.
  - [ ] [L1432-1433](MASTER-BUILD-SPEC-2026-08.md#L1432-L1433) · August requirement — Show current availability and the national flag. Unknown nationality needs a neutral fallback.
  - [ ] [L1435-1436](MASTER-BUILD-SPEC-2026-08.md#L1435-L1436) · D12.4 / X006.4 — Open a player to see the grades behind the recent average, the match adjustment and the effect on value.
  - [ ] [L1437-1440](MASTER-BUILD-SPEC-2026-08.md#L1437-L1440) · D34.6 / D35.2 — Expand the row to distinguish morale from satisfaction with wages, playing time and role.
  - [ ] [L1441](MASTER-BUILD-SPEC-2026-08.md#L1441) · August requirement — Include transfer interest in player details.
  - [ ] [L1443](MASTER-BUILD-SPEC-2026-08.md#L1443) · D83.5 — Check squad row spacing and readability at large text sizes.
- [ ] [40 · Tactics](MASTER-BUILD-SPEC-2026-08.md#L1447-L1473)
  - [ ] [L1449-1451](MASTER-BUILD-SPEC-2026-08.md#L1449-L1451) · X025.1 / D23.1 — Change formation and positioning independently of who occupies the spots.
  - [ ] [L1452-1453](MASTER-BUILD-SPEC-2026-08.md#L1452-L1453) · D12.2 / X026.6 — Give each player a role and an on-field duty. Check who inherits instructions after a swap.
  - [ ] [L1454-1456](MASTER-BUILD-SPEC-2026-08.md#L1454-L1456) · X026.5 / D24.3 — Control team width, mentality and pressing. Distinguish team width from an individual instruction to stay wide.
  - [ ] [L1457-1458](MASTER-BUILD-SPEC-2026-08.md#L1457-L1458) · D13.2 — Keep team tempo and passing separate from any one player’s risk preference.
  - [ ] [L1459-1460](MASTER-BUILD-SPEC-2026-08.md#L1459-L1460) · D24.2 / D24.4 / X026.7 — Test the defensive line and marking assignments separately and in combination.
  - [ ] [L1461-1463](MASTER-BUILD-SPEC-2026-08.md#L1461-L1463) · D24.1 / X026.1 / X026.4 — Allow creative freedom, attacking runs and build-up choices with visible effects.
  - [ ] [L1465-1470](MASTER-BUILD-SPEC-2026-08.md#L1465-L1470) · D23.1 / X025.3 / X025.4 — Retain extreme shapes. Test ten outfield players high up the pitch for greater threat and exposure in transition.
- [ ] [41 · Substitutions](MASTER-BUILD-SPEC-2026-08.md#L1474-L1496)
  - [ ] [L1476-1479](MASTER-BUILD-SPEC-2026-08.md#L1476-L1479) · D40.2 — Put the starting XI, bench and reserves together in the bottom panel during substitution decisions.
  - [ ] [L1481-1485](MASTER-BUILD-SPEC-2026-08.md#L1481-L1485) · D23.2 / D40.2 — Choose two players and validate eligibility before a swap or queued substitution. Keep the current XI if it fails.
  - [ ] [L1487-1493](MASTER-BUILD-SPEC-2026-08.md#L1487-L1493) · August requirement — Rank substitution options by matching position, compatible role, fitness, tactical need, morale and card status.
- [ ] [42 · Position change / training](MASTER-BUILD-SPEC-2026-08.md#L1497-L1516)
  - [ ] [L1499-1506](MASTER-BUILD-SPEC-2026-08.md#L1499-L1506) · D17.5 — Train toward a primary, secondary or entirely new position. Require sustained training before conversion.
  - [ ] [L1508-1513](MASTER-BUILD-SPEC-2026-08.md#L1508-L1513) · D17.5 — Check effects from aptitude, age, similarity between positions, training quality and coaching quality independently.
- [ ] [43 · Match center](MASTER-BUILD-SPEC-2026-08.md#L1517-L1550)
  - [ ] [L1519-1526](MASTER-BUILD-SPEC-2026-08.md#L1519-L1526) · D39.6 / D42.1 — Unify Play Match and Watch Live. Quick Sim returns full statistics immediately. Watch runs the live event feed and animation for the same result.
  - [ ] [L1528-1531](MASTER-BUILD-SPEC-2026-08.md#L1528-L1531) · D40.1 / D40.2 / D40.3 / D40.4 — Pause Manage, change tactics and resume. Confirm that the simulation and major events still agree.
  - [ ] [L1533-1547](MASTER-BUILD-SPEC-2026-08.md#L1533-L1547) · D40.5 — Check possession, shots, shots on target, xG when available, corners, fouls, both card types, offsides, passes, substitutions, saves, tackles and interceptions.
- [ ] [44 · Live match presentation](MASTER-BUILD-SPEC-2026-08.md#L1551-L1576)
  - [ ] [L1553-1558](MASTER-BUILD-SPEC-2026-08.md#L1553-L1558) · August requirement — Check player name or number labels, movement between zones and a ball that tracks the player interaction.
  - [ ] [L1559-1571](MASTER-BUILD-SPEC-2026-08.md#L1559-L1571) · D42.1 — Animate passes, dribbles, tackles, shots, keeper saves, corners, throw-ins, fouls, cards, substitutions, injuries, penalties and goal celebrations.
  - [ ] [L1573](MASTER-BUILD-SPEC-2026-08.md#L1573) · D40.6 — Simulate the entire fixture and focus animation on the meaningful passages.
- [ ] [45 · Event timeline](MASTER-BUILD-SPEC-2026-08.md#L1577-L1597)
  - [ ] [L1579-1588](MASTER-BUILD-SPEC-2026-08.md#L1579-L1588) · D42.1 / D42.4 — Keep the example timeline from the ninth-minute shot through corner, booking, goal, interval, substitution, penalty, save and final whistle.
  - [ ] [L1590-1594](MASTER-BUILD-SPEC-2026-08.md#L1590-L1594) · X009.7 — Attach stoppage time to the event clock, including 45+2 and 90+5. Keep the timeline chronological.
- [ ] [46 · Competitions engine](MASTER-BUILD-SPEC-2026-08.md#L1598-L1629)
  - [ ] [L1600-1602](MASTER-BUILD-SPEC-2026-08.md#L1600-L1602) · X032.2 — Keep the rules version for each competition and season in its history. Test two eras open at once.
  - [ ] [L1604-1607](MASTER-BUILD-SPEC-2026-08.md#L1604-L1607) · X032.3 — Test groups, league phases and round robins separately, including how many matches each side plays.
  - [ ] [L1608-1611](MASTER-BUILD-SPEC-2026-08.md#L1608-L1611) · X032.1 / X032.7 — Track venue order through home and away, single and two leg knockout ties. Confirm the correct leg decides each tie.
  - [ ] [L1612-1614](MASTER-BUILD-SPEC-2026-08.md#L1612-L1614) · D43.3 / D43.4 / X032.6 — Play the required dates before a division swap. Confirm each club has exactly one league next season.
  - [ ] [L1615-1616](MASTER-BUILD-SPEC-2026-08.md#L1615-L1616) · X032.1 / X032.2 — Test an aggregate draw under both historical away goals and modern tiebreak rules.
  - [ ] [L1617-1618](MASTER-BUILD-SPEC-2026-08.md#L1617-L1618) · X032.4 / X032.6 — Test seeded draws, coefficients and pots against that season’s format.
  - [ ] [L1619-1620](MASTER-BUILD-SPEC-2026-08.md#L1619-L1620) · D43.5 — Follow qualification and elimination across competitions. A place in the next event must come from a recorded result.
  - [ ] [L1622-1626](MASTER-BUILD-SPEC-2026-08.md#L1622-L1626) · X032.2 / X032.3 — Verify the transition from 32 clubs in eight groups to 36 clubs in one league. For 2026/27 check eight opponents, four home and four away games and four pots of nine.
- [ ] [47 · Tables and brackets](MASTER-BUILD-SPEC-2026-08.md#L1630-L1661)
  - [ ] [L1632-1638](MASTER-BUILD-SPEC-2026-08.md#L1632-L1638) · D43.1 — For every competition check the current table and reconcile matches played with wins, draws, losses and points.
  - [ ] [L1639-1643](MASTER-BUILD-SPEC-2026-08.md#L1639-L1643) · D43.1 / D43.5 — Keep goals scored, goals allowed, goal difference, form and qualification status consistent with the results.
  - [ ] [L1645-1646](MASTER-BUILD-SPEC-2026-08.md#L1645-L1646) · D43.1 — Check that the goals column displays the recorded pair, for example 25-23, in the right order.
  - [ ] [L1648-1654](MASTER-BUILD-SPEC-2026-08.md#L1648-L1654) · D43.3 / D43.5 / X032.6 — Show actual cup groups, league phases and brackets, with progress, future fixtures, path and eliminated sides.
  - [ ] [L1656-1656](MASTER-BUILD-SPEC-2026-08.md#L1656) · August requirement — Check that each competition page shows its own data. A domestic cup must never show the European table.
  - [ ] [L1658-1658](MASTER-BUILD-SPEC-2026-08.md#L1658) · D43.5 / X032.6 — Keep undecided opponents out of confirmed fixtures. Check the display before either semi-final finishes and again after only one result.
- [ ] [48 · Soccer Career 2.0](MASTER-BUILD-SPEC-2026-08.md#L1662-L1678)
  - [ ] [L1664-1665](MASTER-BUILD-SPEC-2026-08.md#L1664-L1665) · August requirement — Connect off-field decisions to interactive matches and future career opportunities.
  - [ ] [L1667-1671](MASTER-BUILD-SPEC-2026-08.md#L1667-L1671) · D09.1 / D14.1 — Start at a young age in an academy. Show modest initial ability and a range of potential outcomes.
  - [ ] [L1673-1675](MASTER-BUILD-SPEC-2026-08.md#L1673-L1675) · D09.1 / D14.1 — Test rare high potential across many starts. Require development even for exceptional prospects.
- [ ] [49 · Player development](MASTER-BUILD-SPEC-2026-08.md#L1679-L1705)
  - [ ] [L1681-1685](MASTER-BUILD-SPEC-2026-08.md#L1681-L1685) · D17.1 / D17.2 / X020.7 / D18.3 — Let training, drills, rest and recovery compete for the same time. Check fatigue and skill change for each choice.
  - [ ] [L1686-1686](MASTER-BUILD-SPEC-2026-08.md#L1686) · August requirement — Include nutrition as a player development choice and measure its effect over time.
  - [ ] [L1687-1689](MASTER-BUILD-SPEC-2026-08.md#L1687-L1689) · D17.2 / D17.5 — Keep coaching, individual work and learning a position distinct. Show their separate effects on progress.
  - [ ] [L1690-1692](MASTER-BUILD-SPEC-2026-08.md#L1690-L1692) · August requirement — Offer tactical study and physical and mental development. Verify each improves the relevant abilities in play.
  - [ ] [L1694-1699](MASTER-BUILD-SPEC-2026-08.md#L1694-L1699) · D14.1 / D14.2 / D14.3 / D14.4 — Compare development against age, potential, training quality, minutes and injuries, varying one at a time.
  - [ ] [L1700-1702](MASTER-BUILD-SPEC-2026-08.md#L1700-L1702) · D14.2 — Show how consistency, player choices and lifestyle change the results of otherwise identical plans.
- [ ] [50 · Interactive training drills](MASTER-BUILD-SPEC-2026-08.md#L1706-L1751)
  - [ ] [L1708-1713](MASTER-BUILD-SPEC-2026-08.md#L1708-L1713) · D17.2 — Test goalkeeper dives, catching, reactions, penalty saves and positioning as distinct skills.
  - [ ] [L1715-1719](MASTER-BUILD-SPEC-2026-08.md#L1715-L1719) · D17.2 — Test tackle timing, interceptions, aerial duels and tracking a runner. Score the defensive action and its timing.
  - [ ] [L1721-1725](MASTER-BUILD-SPEC-2026-08.md#L1721-L1725) · D17.2 — For midfielders, check target passing, vision, first touch and decisions under pressure.
  - [ ] [L1727-1730](MASTER-BUILD-SPEC-2026-08.md#L1727-L1730) · D17.2 — For wingers, test dribbling, crossing and beating a defender one on one.
  - [ ] [L1732-1736](MASTER-BUILD-SPEC-2026-08.md#L1732-L1736) · D17.2 — For strikers, test finishing, timing, volleys and headers. Check which skill receives the reward.
  - [ ] [L1738-1741](MASTER-BUILD-SPEC-2026-08.md#L1738-L1741) · D17.2 — In free kicks, vary aim, curve and power independently and check the flight and result.
  - [ ] [L1743-1748](MASTER-BUILD-SPEC-2026-08.md#L1743-L1748) · D17.2 — Check click, drag, hold, swipe and keyboard controls for the drills. Interrupt an attempt and verify the reward limit on return.
- [ ] [51 · Player life](MASTER-BUILD-SPEC-2026-08.md#L1752-L1774)
  - [ ] [L1754-1755](MASTER-BUILD-SPEC-2026-08.md#L1754-L1755) · D65.1 / X093.2 / X094.3 — Track family visits and promises alongside training, travel and match dates.
  - [ ] [L1756-1757](MASTER-BUILD-SPEC-2026-08.md#L1756-L1757) · D66.1 / D66.5 / D66.6 / X093.6 / X093.7 / X094.6 — Maintain friendships, shared plans and relationships through a move or a missed commitment. Preserve distinct outcomes for each person.
  - [ ] [L1758-1758](MASTER-BUILD-SPEC-2026-08.md#L1758) · D68.2 / X094.1 / X096.2 / X096.3 — Housing decisions need a home that persists, has a cost and can move with the household.
  - [ ] [L1759-1760](MASTER-BUILD-SPEC-2026-08.md#L1759-L1760) · D68.4 / X097.4 / X098.3 / X098.4 — Check transport availability, time spent in transit and its cost when destinations change.
  - [ ] [L1761-1761](MASTER-BUILD-SPEC-2026-08.md#L1761) · August requirement — Retain hobbies as recurring personal choices, including those that do not depend on access to a particular venue.
  - [ ] [L1762-1762](MASTER-BUILD-SPEC-2026-08.md#L1762) · D65.3 / X095.5 — Include study time, qualifications and educational opportunities in a career.
  - [ ] [L1763-1764](MASTER-BUILD-SPEC-2026-08.md#L1763-L1764) · D67.2 / X100.1 / X100.7 / X100.8 — Keep the consequences of fame and social media distinct. Record following and public reactions to posts.
  - [ ] [L1765-1766](MASTER-BUILD-SPEC-2026-08.md#L1765-L1766) · D65.4 / D68.1 / X100.3 — Check that endorsements carry obligations and actual payments through to personal finances.
  - [ ] [L1767-1769](MASTER-BUILD-SPEC-2026-08.md#L1767-L1769) · D65.5 / D65.6 — Consider effects on recovery, commitments and availability after accepting or turning down a lifestyle choice.
  - [ ] [L1771-1771](MASTER-BUILD-SPEC-2026-08.md#L1771) · August requirement — Handle risky events responsibly. Exclude glamorization of illicit drug use and instructions for dangerous conduct.
- [ ] [52 · Sponsorships / brand](MASTER-BUILD-SPEC-2026-08.md#L1775-L1791)
  - [ ] [L1777-1779](MASTER-BUILD-SPEC-2026-08.md#L1777-L1779) · D65.4 — Distinguish boot and apparel deals. Check what each contract requires and whether scheduling the sponsor appearance meets those terms.
  - [ ] [L1780-1780](MASTER-BUILD-SPEC-2026-08.md#L1780) · X100.1 / X100.3 — Let an athlete develop a personal brand independently of sponsored posts.
  - [ ] [L1781-1781](MASTER-BUILD-SPEC-2026-08.md#L1781) · X100.3 — Social sponsorships must disclose which post, commitments and payment the player accepts.
  - [ ] [L1782-1782](MASTER-BUILD-SPEC-2026-08.md#L1782) · D67.4 — Retain opportunities for local endorsements, including early in a career.
  - [ ] [L1784-1786](MASTER-BUILD-SPEC-2026-08.md#L1784-L1786) · D67.6 / X100.7 / X100.8 — Compare the same public incident at low and high fame. Increased visibility should bring more opportunities and scrutiny.
  - [ ] [L1788-1788](MASTER-BUILD-SPEC-2026-08.md#L1788) · August requirement — Use original sponsor brands unless a particular real brand is licensed for this use.
- [ ] [53 · Media / headlines](MASTER-BUILD-SPEC-2026-08.md#L1792-L1816)
  - [ ] [L1794-1795](MASTER-BUILD-SPEC-2026-08.md#L1794-L1795) · D45.3 / D45.6 — Trace every post-match reaction back to the match it covers.
  - [ ] [L1796-1796](MASTER-BUILD-SPEC-2026-08.md#L1796) · D45.2 / D45.4 / D67.2 — Make transfer rumors distinguishable from agreed moves and correct a collapsed deal.
  - [ ] [L1797-1799](MASTER-BUILD-SPEC-2026-08.md#L1797-L1799) · D45.5 / D45.6 / D67.6 — Give the manager, supporters and rivals distinct responses to what happened.
  - [ ] [L1800-1800](MASTER-BUILD-SPEC-2026-08.md#L1800) · D45.3 / D18.2 — Tie injury news to a recorded injury and the current assessment.
  - [ ] [L1801-1802](MASTER-BUILD-SPEC-2026-08.md#L1801-L1802) · D22.1 / D45.3 — Show award and form discussion grounded in the correct period, stats and performances.
  - [ ] [L1803-1803](MASTER-BUILD-SPEC-2026-08.md#L1803) · D45.2 / D67.2 — Treat a contract rumor separately from both a confirmed agreement and a transfer rumor.
  - [ ] [L1805-1805](MASTER-BUILD-SPEC-2026-08.md#L1805) · D45.3 — Require every underlying event and number in generated news to come from the simulation or recorded data.
  - [ ] [L1807-1813](MASTER-BUILD-SPEC-2026-08.md#L1807-L1813) · D45.3 — In the two-goal example, verify both the brace and advancement before naming a semifinalist. Do not allow generated language to invent a result.
- [ ] [54 · Player relationships](MASTER-BUILD-SPEC-2026-08.md#L1817-L1844)
  - [ ] [L1819-1822](MASTER-BUILD-SPEC-2026-08.md#L1819-L1822) · D19.1 / D19.6 / D66.2 / D66.3 / D66.4 / X019.8 — Separate the manager, coaches and individual teammates. A decision involving one person must not change every relationship.
  - [ ] [L1823-1825](MASTER-BUILD-SPEC-2026-08.md#L1823-L1825) · D67.1 / D67.6 / X100.2 / X100.4 — Distinguish the board, supporters and media. Record different reactions when an answer matters to more than one group.
  - [ ] [L1827-1829](MASTER-BUILD-SPEC-2026-08.md#L1827-L1829) · August requirement — Let a player explicitly request a transfer or salary increase and receive an answer. A preference or a new offer alone does not satisfy either request.
  - [ ] [L1830-1831](MASTER-BUILD-SPEC-2026-08.md#L1830-L1831) · D19.2 / D19.3 / D19.5 — A request for more minutes or a starting role should earn a clear response and have an observable effect on future selection.
  - [ ] [L1832-1832](MASTER-BUILD-SPEC-2026-08.md#L1832) · August requirement — Allow an explicit captaincy request. Preserve the appointment decision and its effect on the dressing room.
  - [ ] [L1833-1833](MASTER-BUILD-SPEC-2026-08.md#L1833) · D17.5 — Separate a request for a new position from retraining. Test both the manager response and the ability to play the role.
  - [ ] [L1835-1838](MASTER-BUILD-SPEC-2026-08.md#L1835-L1838) · D19.6 / X019.3 / X093.5 / X093.6 — Apply and persist consequences for morale, trust and loyalty. Check that reopening the same choice cannot apply them twice.
  - [ ] [L1839-1841](MASTER-BUILD-SPEC-2026-08.md#L1839-L1841) · X019.4 / X019.8 / D66.2 / D66.5 — Test performance, dressing room and transfer effects after relationships change. Review actual match and market behavior as well as displayed values.
- [ ] [55 · Rivalry system](MASTER-BUILD-SPEC-2026-08.md#L1845-L1861)
  - [ ] [L1847-1850](MASTER-BUILD-SPEC-2026-08.md#L1847-L1850) · D39.1 / D45.5 / X100.6 — Keep club, personal and media rivals distinct, including when the player switches teams.
  - [ ] [L1852-1856](MASTER-BUILD-SPEC-2026-08.md#L1852-L1856) · D39.1 / D67.6 / X100.6 — Verify when rivalry influences the headlines, intensity of a match, player motivation and supporter response.
  - [ ] [L1857-1858](MASTER-BUILD-SPEC-2026-08.md#L1857-L1858) · D22.2 / X100.6 — Retain rivalry at social events and check any effect on awards against the displayed voting explanation.
- [ ] [56 · International career](MASTER-BUILD-SPEC-2026-08.md#L1862-L1876)
  - [ ] [L1864-1865](MASTER-BUILD-SPEC-2026-08.md#L1864-L1865) · D21.1 / X033.8 — Keep youth selections and age-group appearances separate from senior eligibility and caps.
  - [ ] [L1866](MASTER-BUILD-SPEC-2026-08.md#L1866) · D21.3 / D21.5 — A senior call-up is distinct from a debut. Verify a substitute who never leaves the bench.
  - [ ] [L1867](MASTER-BUILD-SPEC-2026-08.md#L1867) · D21.5 / X033.7 / X034.7 — Keep qualifying, squad selection, finals results and individual awards distinct. Check tied scorers against the recorded tournament.
  - [ ] [L1868](MASTER-BUILD-SPEC-2026-08.md#L1868) · D21.2 / X033.3 — Make selection pressure visible before the final squad announcement and explain exclusions.
  - [ ] [L1869](MASTER-BUILD-SPEC-2026-08.md#L1869) · D23.6 / X033.8 — Track national captaincy separately from a club appointment, including after an international retirement.
  - [ ] [L1870](MASTER-BUILD-SPEC-2026-08.md#L1870) · X033.8 / D21.6 — Keep national goals and caps out of club totals and stop new caps during international retirement.
  - [ ] [L1872-1873](MASTER-BUILD-SPEC-2026-08.md#L1872-L1873) · D03.2 — Offer a national team job in Club Manager only when international management is enabled.
- [ ] [57 · College Football Dynasty 2.0](MASTER-BUILD-SPEC-2026-08.md#L1877-L1909)
  - [ ] [L1879-1879](MASTER-BUILD-SPEC-2026-08.md#L1879) · August requirement — Run college football on a campus calendar with its own eligibility rules and institutions. Check that professional employment rules cannot leak into the college simulation.
  - [ ] [L1881-1882](MASTER-BUILD-SPEC-2026-08.md#L1881-L1882) · D53.1 / D53.2 / D53.3 / D53.4 / D53.6 / X052.1 / X052.3 / X052.4 / X053.7 — Track regional recruiting, contact budgets, visits, promises and signing periods from initial interest through a possible change of commitment.
  - [ ] [L1883-1883](MASTER-BUILD-SPEC-2026-08.md#L1883) · August requirement — Keep name, image and likeness agreements distinct from scholarships. Check their terms, eligibility and the rules for the chosen season.
  - [ ] [L1884-1884](MASTER-BUILD-SPEC-2026-08.md#L1884) · D54.4 / D54.5 / X053.8 — Follow transfers in both directions through the portal and release the original roster place only after a move is confirmed.
  - [ ] [L1885-1886](MASTER-BUILD-SPEC-2026-08.md#L1885-L1886) · D54.1 / D54.2 / D54.3 / X051.1 / X051.2 / X051.7 — A student who misses an academic or appearance threshold needs a reason and a route back to eligibility. Check redshirt appearances separately.
  - [ ] [L1887-1887](MASTER-BUILD-SPEC-2026-08.md#L1887) · D53.5 / X052.7 — Check the scholarship balance before and after a withdrawal. Release only the place held by that offer.
  - [ ] [L1888-1890](MASTER-BUILD-SPEC-2026-08.md#L1888-L1890) · X053.3 / X053.4 / X053.5 / X053.6 — After realignment, rebuild conference dates, retain protected games and calculate schedule strength from actual opponents. Check the effect on playoff seeding.
  - [ ] [L1891-1892](MASTER-BUILD-SPEC-2026-08.md#L1891-L1892) · D39.1 / X052.6 / X053.3 — Give individual schools their own traditions for rival fixtures and campus visits. Check the festivities and the next recruiting decision.
  - [ ] [L1893-1893](MASTER-BUILD-SPEC-2026-08.md#L1893) · August requirement — Keep donors distinct from the student section and the athletic department. Test the effect of losing donor support.
  - [ ] [L1894-1895](MASTER-BUILD-SPEC-2026-08.md#L1894-L1895) · D45.6 — Track local and national coverage and distinguish TV appearances from other media attention.
  - [ ] [L1896-1897](MASTER-BUILD-SPEC-2026-08.md#L1896-L1897) · X053.1 / X053.2 / D25.2 / D26.6 / D14.2 — A coaching change should affect staff roles, practice allocation and player development. Preserve the coaching tree when a coordinator leaves.
  - [ ] [L1899-1904](MASTER-BUILD-SPEC-2026-08.md#L1899-L1904) · X053.3 / D39.1 — Check blackout and whiteout games, rivalry week and the student section. Compare home games with neutral fixtures for a measurable home advantage.
  - [ ] [L1906-1906](MASTER-BUILD-SPEC-2026-08.md#L1906) · August requirement — Label generated athletes as fictional. Never attribute their biographies or results to real students.
- [ ] [58 · Draft night presentation](MASTER-BUILD-SPEC-2026-08.md#L1910-L1935)
  - [ ] [L1912-1918](MASTER-BUILD-SPEC-2026-08.md#L1912-L1918) · D54.6 / D44.2 — Check draft night in the NFL, NBA, MLB, NHL and WNBA and follow a college graduate into the same draft class.
  - [ ] [L1920-1923](MASTER-BUILD-SPEC-2026-08.md#L1920-L1923) · D31.3 / D31.4 — Announce the selection, introduce the broadcast or commissioner and show the team identity. After a trade, show the franchise that owns the pick.
  - [ ] [L1924-1927](MASTER-BUILD-SPEC-2026-08.md#L1924-L1927) · D29.4 / D30.1 / D30.3 — The prospect card must identify the selected athlete by image or avatar, position and scouting summary. Retain uncertainty from the actual scouting report.
  - [ ] [L1928-1930](MASTER-BUILD-SPEC-2026-08.md#L1928-L1930) · D45.6 / D31.5 — Present analyst and supporter reactions before advancing to the next pick. Keep automated later rounds in the correct order.
  - [ ] [L1932-1932](MASTER-BUILD-SPEC-2026-08.md#L1932) · D31.3 — Give the selection a deliberate pause. Verify that skipping an animation, reducing motion and resuming do not duplicate a pick.
- [ ] [59 · Front office engine, universal](MASTER-BUILD-SPEC-2026-08.md#L1936-L1956)
  - [ ] [L1938-1940](MASTER-BUILD-SPEC-2026-08.md#L1938-L1940) · D38.1 / D37.2 / D37.5 — Maintain a common roster and salary ledger with competition-specific legality checks.
  - [ ] [L1941-1942](MASTER-BUILD-SPEC-2026-08.md#L1941-L1942) · D32.1 / D32.5 / D33.2 / D30.6 / D31.1 — Share the trade and draft records so the same player or eligible future pick cannot be dealt twice.
  - [ ] [L1943-1944](MASTER-BUILD-SPEC-2026-08.md#L1943-L1944) · D36.2 / D36.4 / D36.5 / D29.4 / D29.6 — Use scouting evidence and report dates when negotiating for an unsigned player. Verify an unsuccessful bid leaves the player available.
  - [ ] [L1945-1946](MASTER-BUILD-SPEC-2026-08.md#L1945-L1946) · D25.4 / D27.1 / D28.6 — Keep coaching duties, owner expectations and executive appointments distinct.
  - [ ] [L1947-1948](MASTER-BUILD-SPEC-2026-08.md#L1947-L1948) · D45.3 / D45.6 / D26.3 / D26.5 — Retain the source of a staff change and the resulting media reaction, staffing cost and vacancy.
  - [ ] [L1949-1951](MASTER-BUILD-SPEC-2026-08.md#L1949-L1951) · D19.2 / D19.5 / D45.6 / D28.5 — Track player relationships, supporter sentiment and finances separately. Check each against an actual front office decision.
  - [ ] [L1953-1953](MASTER-BUILD-SPEC-2026-08.md#L1953) · August requirement — Configure roster, trade, contract and draft rules by sport and season. Disable rules that do not apply in that competition.
- [ ] [60 · NBA Front Office](MASTER-BUILD-SPEC-2026-08.md#L1957-L1976)
  - [ ] [L1959-1961](MASTER-BUILD-SPEC-2026-08.md#L1959-L1961) · D37.5 / D50.1 / D50.2 / D50.3 / X039.1 / X039.4 — Reconcile NBA cap holds, exceptions, room and luxury tax after a change. Explain why tax cost and available cap space can differ.
  - [ ] [L1962-1962](MASTER-BUILD-SPEC-2026-08.md#L1962) · D37.1 / D37.2 / D37.6 / D50.5 / X039.5 — Test guarantees, extensions and option decisions, including the rookie timeline.
  - [ ] [L1963-1963](MASTER-BUILD-SPEC-2026-08.md#L1963) · D32.5 / D33.3 / D50.1 / D50.4 / X039.6 / X039.7 — Check salary matching, restrictions, pick protection and swaps for all participating teams before committing an NBA trade.
  - [ ] [L1964-1964](MASTER-BUILD-SPEC-2026-08.md#L1964) · D36.4 / X039.1 / X039.2 / X039.3 / X039.4 — Test restricted free agency, competing offers, matching rights and the cap charge after the final decision.
  - [ ] [L1965-1966](MASTER-BUILD-SPEC-2026-08.md#L1965-L1966) · D50.6 / X040.2 / D29.4 / D30.1 / D31.4 — Use the recorded lottery order and scouting work when selecting prospects. Track which team controls each selection.
  - [ ] [L1967-1968](MASTER-BUILD-SPEC-2026-08.md#L1967-L1968) · D14.2 / D49.1 / D49.2 / D49.3 / X038.1 / X038.7 / X038.8 — Check development opportunities and rotation minutes, including staggered starters, overtime and reserve minutes in a blowout.
  - [ ] [L1969-1970](MASTER-BUILD-SPEC-2026-08.md#L1969-L1970) · August requirement — Apply the season’s play-in rules before seeding the NBA playoffs. Keep the two sets of results and qualification paths distinct.
  - [ ] [L1971-1971](MASTER-BUILD-SPEC-2026-08.md#L1971) · D49.6 / X035.7 — Reconcile season and lineup statistics with the team schedule, including shot attempts and assisted makes.
  - [ ] [L1972-1973](MASTER-BUILD-SPEC-2026-08.md#L1972-L1973) · D46.1 / D46.3 / D44.5 — Review awards and retirements before rollover. Keep player retirement and jersey retirement separate.
- [ ] [61 · NFL Front Office](MASTER-BUILD-SPEC-2026-08.md#L1977-L1995)
  - [ ] [L1979-1980](MASTER-BUILD-SPEC-2026-08.md#L1979-L1980) · D51.3 / D51.4 / D51.5 / D51.6 / X048.2 / X048.4 — Reconcile NFL cap room, bonus allocations, restructures, rollover and dead money for each year.
  - [ ] [L1981](MASTER-BUILD-SPEC-2026-08.md#L1981) · D31.1 / D31.2 / D31.4 / D31.6 / X049.4 — Track the NFL pick owner and combine record through draft trades, selection and later class reviews.
  - [ ] [L1982](MASTER-BUILD-SPEC-2026-08.md#L1982) · D36.2 / D36.4 / D36.5 / X048.6 / X048.8 — Check tenders, unsigned player negotiations, rival bids and the applicable compensatory projection.
  - [ ] [L1983](MASTER-BUILD-SPEC-2026-08.md#L1983) · D38.1 / D38.2 / D38.3 / D38.4 — Resolve an NFL waiver order, claimed player, contract and roster vacancy together.
  - [ ] [L1984](MASTER-BUILD-SPEC-2026-08.md#L1984) · X048.5 — Verify franchise tag eligibility, deadline, one-club limit and payroll consequences under the selected rules.
  - [ ] [L1985](MASTER-BUILD-SPEC-2026-08.md#L1985) · D51.1 / D51.2 / X047.1 / X047.2 / X047.3 / X047.4 / X047.5 / X047.6 / X047.7 / X047.8 — Follow the starter, backup, specialist and practice squad depth chart through an injury affecting several packages.
  - [ ] [L1986](MASTER-BUILD-SPEC-2026-08.md#L1986) · D37.2 / D37.6 / X048.1 / X048.3 / X048.7 — Apply signing bonus, guarantees, vesting, cut timing and early renewal terms to a signed NFL deal.
  - [ ] [L1987-1988](MASTER-BUILD-SPEC-2026-08.md#L1987-L1988) · X049.1 / X049.2 / X049.3 / D25.4 / D26.2 — Compare measurements and scouting evidence. Verify the coaching staff and scheme affect positional fit.
  - [ ] [L1989](MASTER-BUILD-SPEC-2026-08.md#L1989) · D32.1 / D32.2 / D32.3 / D32.4 / D32.5 — Check a package against cap and roster legality on both sides. Protect locked NFL assets.
  - [ ] [L1990-1991](MASTER-BUILD-SPEC-2026-08.md#L1990-L1991) · August requirement — Advance the NFL playoff field to a single Super Bowl winner. Preserve seeding, results and championship credit.
  - [ ] [L1992](MASTER-BUILD-SPEC-2026-08.md#L1992) · D14.2 / D14.3 / D14.4 — Check NFL development against usage, coaching, age and injury history.
- [ ] [62 · MLB Front Office](MASTER-BUILD-SPEC-2026-08.md#L1996-L2013)
  - [ ] [L1998-1999](MASTER-BUILD-SPEC-2026-08.md#L1998-L1999) · August requirement — Reconcile each MLB club’s 162 regular season games against opponents, standings, delayed games and the playoff boundary.
  - [ ] [L2000-2001](MASTER-BUILD-SPEC-2026-08.md#L2000-L2001) · D55.1 / D55.2 / D55.3 / D55.4 / X057.1 / X057.2 / X057.3 / X057.5 — Track roster protection, waiver status, assignment, option use, call-ups and service time. Each player occupies one level.
  - [ ] [L2002-2003](MASTER-BUILD-SPEC-2026-08.md#L2002-L2003) · D56.1 / D56.2 — Honor the pitching rotation, bullpen workload and recovery before making a reliever available.
  - [ ] [L2004-2005](MASTER-BUILD-SPEC-2026-08.md#L2004-L2005) · D55.5 / X057.5 / X057.6 — Confirm service eligibility and tender timing. Feed the actual arbitration salary into MLB payroll.
  - [ ] [L2006-2007](MASTER-BUILD-SPEC-2026-08.md#L2006-L2007) · D36.4 / D38.6 / X057.7 — Distinguish free signings from trades after the deadline. Check eligibility, competing bids and winter moves.
  - [ ] [L2008](MASTER-BUILD-SPEC-2026-08.md#L2008) · X057.4 / D31.4 — Apply the MLB draft signing pool to each accepted contract. Leave unsigned picks out of the active roster.
  - [ ] [L2009](MASTER-BUILD-SPEC-2026-08.md#L2009) · D38.4 / D38.5 / X057.3 — Track injured list placement, replacement call-up and reinstatement without duplicating players.
  - [ ] [L2010](MASTER-BUILD-SPEC-2026-08.md#L2010) · X057.8 — Check postseason eligibility, series results and the championship against the selected MLB rules.
- [ ] [63 · NHL Front Office](MASTER-BUILD-SPEC-2026-08.md#L2014-L2030)
  - [ ] [L2016-2017](MASTER-BUILD-SPEC-2026-08.md#L2016-L2017) · D58.4 / X062.7 — Enforce the NHL hard cap after salary retention, recalls, new signings and trades.
  - [ ] [L2018-2019](MASTER-BUILD-SPEC-2026-08.md#L2018-L2019) · D57.1 / D57.2 / D57.3 / D57.5 / X059.1 / X059.4 / X059.5 / X059.8 — Check forward lines, defensive pairs, special teams, ice time and opponent matchups after a penalty.
  - [ ] [L2020](MASTER-BUILD-SPEC-2026-08.md#L2020) · D57.4 / X061.7 / X061.8 — Reconcile goalie rotation, back-to-back rest, starts and shutout credit.
  - [ ] [L2021](MASTER-BUILD-SPEC-2026-08.md#L2021) · D58.2 / D58.3 / X062.1 / X062.2 / X062.3 — Apply NHL entry terms, qualifying offers, arbitration and movement clauses with the right timing.
  - [ ] [L2022](MASTER-BUILD-SPEC-2026-08.md#L2022) · X062.6 / X062.8 / D31.4 — Track selection ownership, unsigned draft rights and applicable expansion protection separately.
  - [ ] [L2023](MASTER-BUILD-SPEC-2026-08.md#L2023) · D58.2 / D58.3 / D58.4 / D58.6 / X062.7 — Review deadline rentals, clause consent and retained salary before and after the NHL trade.
  - [ ] [L2024](MASTER-BUILD-SPEC-2026-08.md#L2024) · D36.1 / D36.4 / X062.2 / X062.4 — Separate restricted and unrestricted offers, camp invitations and signed NHL contracts.
  - [ ] [L2025-2026](MASTER-BUILD-SPEC-2026-08.md#L2025-L2026) · X059.2 / X059.7 — Check NHL playoff rounds, regular season overtime and shootouts against postseason overtime rules.
  - [ ] [L2027](MASTER-BUILD-SPEC-2026-08.md#L2027) · D58.1 / D58.5 / X062.5 — Verify affiliate assignments, development and recall with waiver exposure and roster limits.
- [ ] [64 · WNBA expansion](MASTER-BUILD-SPEC-2026-08.md#L2031-L2051)
  - [ ] [L2033-2035](MASTER-BUILD-SPEC-2026-08.md#L2033-L2035) · August requirement — Include WNBA throughout the sport catalog and initial game families.
  - [ ] [L2036-2038](MASTER-BUILD-SPEC-2026-08.md#L2036-L2038) · August requirement — Build WNBA Grid, Connections and Higher or Lower.
  - [ ] [L2039-2042](MASTER-BUILD-SPEC-2026-08.md#L2039-L2042) · August requirement — Provide WNBA Career Path, Starting Five, Rarity and Conquest.
  - [ ] [L2043-2046](MASTER-BUILD-SPEC-2026-08.md#L2043-L2046) · August requirement — Cover WNBA Front Office, My Career, Draft and Fantasy Draft as distinct modes.
  - [ ] [L2048](MASTER-BUILD-SPEC-2026-08.md#L2048) · D81.2 / D81.4 / X112.5 — Resolve season rules and team count from verified WNBA data. Check 44 and 50 game schedules against the relevant editions.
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
  - [ ] [L2154-2157](MASTER-BUILD-SPEC-2026-08.md#L2154-L2157) · D72.1 — Distinguish current, recent and all-time NBA Stat Line pools.
- [ ] [69 · Universal draft engine](MASTER-BUILD-SPEC-2026-08.md#L2161-L2187)
  - [ ] [L2163-2171](MASTER-BUILD-SPEC-2026-08.md#L2163-L2171) · X040.1 / D76.1 / D72.1 — Retain fantasy, position, auction, snake, salary-cap, historical, current and custom drafts. Check each allowed combination.
  - [ ] [L2173](MASTER-BUILD-SPEC-2026-08.md#L2173) · X112.2 — Keep the roster slots for each sport when selecting a format and validate the resulting team size.
  - [ ] [L2175-2184](MASTER-BUILD-SPEC-2026-08.md#L2175-L2184) · X110.4 — Show roster, available players, current pick, empty slots, budget, team rating and bench without excessive scrolling.
- [ ] [70 · Sign the Player auction rework](MASTER-BUILD-SPEC-2026-08.md#L2188-L2207)
  - [ ] [L2190-2195](MASTER-BUILD-SPEC-2026-08.md#L2190-L2195) · August requirement — Draw a position, open with a strong player and show their listed value. Reveal only the current player in the lot.
  - [ ] [L2196-2199](MASTER-BUILD-SPEC-2026-08.md#L2196-L2199) · August requirement — One bidder can sign at the listed price. Multiple bidders compete. With no bids, lower the price until acceptance or expiry. Only accept bids for the current player.
  - [ ] [L2200-2204](MASTER-BUILD-SPEC-2026-08.md#L2200-L2204) · D76.5 — Resolve each position, fill every squad, then simulate the teams. Check that passing on an early bid can pay off.
- [ ] [71 · Sports Bingo](MASTER-BUILD-SPEC-2026-08.md#L2208-L2235)
  - [ ] [L2210-2218](MASTER-BUILD-SPEC-2026-08.md#L2210-L2218) · D73.1 / D73.3 / X106.4 — Check all eight Bingo conditions against a named data edition. Include ratings, age, nationality, league, awards, position, team and historical achievements.
  - [ ] [L2220-2221](MASTER-BUILD-SPEC-2026-08.md#L2220-L2221) · D73.3 / X106.6 — Reveal players or packs and show which squares a player can fill. Enforce the board’s reuse policy.
  - [ ] [L2223-2229](MASTER-BUILD-SPEC-2026-08.md#L2223-L2229) · August requirement — Retain solo, pass-and-play, online, computer opponent, friend room and custom restrictions as distinct options.
  - [ ] [L2231-2232](MASTER-BUILD-SPEC-2026-08.md#L2231-L2232) · August requirement — Use virtual packs only. No cash is involved.
- [ ] [72 · Search and Discard](MASTER-BUILD-SPEC-2026-08.md#L2236-L2255)
  - [ ] [L2238-2241](MASTER-BUILD-SPEC-2026-08.md#L2238-L2241) · August requirement — Build an XI one player at a time with a keep or discard decision for every reveal.
  - [ ] [L2242-2245](MASTER-BUILD-SPEC-2026-08.md#L2242-L2245) · D76.5 / D78.1 — Simulate the completed team against the computer, a friend and an online opponent.
  - [ ] [L2247-2252](MASTER-BUILD-SPEC-2026-08.md#L2247-L2252) · X081.2 — Compare team strength, chemistry, tactical fit, score and match statistics.
- [ ] [73 · Player Stock Market](MASTER-BUILD-SPEC-2026-08.md#L2256-L2273)
  - [ ] [L2258-2262](MASTER-BUILD-SPEC-2026-08.md#L2258-L2262) · D72.1 — Use period statistics from a chosen historic year and advance to the current era.
  - [ ] [L2263-2266](MASTER-BUILD-SPEC-2026-08.md#L2263-L2266) · August requirement — Fill one position per pick. Performance moves the player’s value. Keep unnecessary biography clues out of the default mode.
  - [ ] [L2268-2270](MASTER-BUILD-SPEC-2026-08.md#L2268-L2270) · August requirement — Keep answers hidden until the choice and use original presentation for the owner’s video concept.
- [ ] [74 · Rarity](MASTER-BUILD-SPEC-2026-08.md#L2274-L2293)
  - [ ] [L2276-2277](MASTER-BUILD-SPEC-2026-08.md#L2276-L2277) · X107.8 — Explain before the guess that the aim is to choose the least popular valid answer.
  - [ ] [L2279-2284](MASTER-BUILD-SPEC-2026-08.md#L2279-L2284) · X107.8 — Reveal three or five rare choices without identifying the single rarest response.
  - [ ] [L2286-2290](MASTER-BUILD-SPEC-2026-08.md#L2286-L2290) · D77.1 — Issue a daily session token and record results on the server. A retry or reset must not disclose extra choices.
- [ ] [75 · World XI](MASTER-BUILD-SPEC-2026-08.md#L2294-L2313)
  - [ ] [L2296-2305](MASTER-BUILD-SPEC-2026-08.md#L2296-L2305) · X081.5 — Check the position matrix on every formation. A right winger alone cannot cover either wing-back slot, right-back or left midfield.
  - [ ] [L2307-2310](MASTER-BUILD-SPEC-2026-08.md#L2307-L2310) · X081.5 — Allow an exception for an exact, verified role in the appropriate mode. Test a centre-forward with and without evidence of playing right wing.
- [ ] [76 · Build Your XI](MASTER-BUILD-SPEC-2026-08.md#L2314-L2334)
  - [ ] [L2316-2320](MASTER-BUILD-SPEC-2026-08.md#L2316-L2320) · X081.5 — Check current or historical positions, verified history, era and team membership for each pick.
  - [ ] [L2322-2328](MASTER-BUILD-SPEC-2026-08.md#L2322-L2328) · X081.2 / D23.3 — Test role fit, chemistry and ratings against simulated team performance and a detailed result.
  - [ ] [L2330-2331](MASTER-BUILD-SPEC-2026-08.md#L2330-L2331) · X081.5 — Refuse a goalkeeper at central midfield even if a broad search returns that player.
- [ ] [77 · Banker offer / player deal games](MASTER-BUILD-SPEC-2026-08.md#L2335-L2351)
  - [ ] [L2337-2344](MASTER-BUILD-SPEC-2026-08.md#L2337-L2344) · August requirement — Calculate banker offers from the actual squad rating distribution, positions, budget, rarity and unfilled needs.
  - [ ] [L2346-2348](MASTER-BUILD-SPEC-2026-08.md#L2346-L2348) · August requirement — A 78-rated offer for a squad of 90-rated starters should compare poorly unless the objective rewards that trade.
- [ ] [78 · Rebuild 2.0](MASTER-BUILD-SPEC-2026-08.md#L2352-L2381)
  - [ ] [L2354-2356](MASTER-BUILD-SPEC-2026-08.md#L2354-L2356) · August requirement — Replace unclear labels in Rebuild with familiar football management terms.
  - [ ] [L2358-2362](MASTER-BUILD-SPEC-2026-08.md#L2358-L2362) · D26.1 / D26.2 — Use appropriate real managers or attributed fictional candidates. Compare the available pool and fit across clubs.
  - [ ] [L2364-2369](MASTER-BUILD-SPEC-2026-08.md#L2364-L2369) · August requirement — Keep all five board outcomes from good through catastrophic. Test the effect of each envelope.
  - [ ] [L2371-2378](MASTER-BUILD-SPEC-2026-08.md#L2371-L2378) · D27.1 — Make club demands distinct. Include the Barcelona examples for youth, finances, stars, brand and revenue.
- [ ] [79 · Rebuild loop](MASTER-BUILD-SPEC-2026-08.md#L2382-L2412)
  - [ ] [L2384-2387](MASTER-BUILD-SPEC-2026-08.md#L2384-L2387) · D80.1 — Open Rebuild with the XI, board envelope and finance envelope only.
  - [ ] [L2389-2395](MASTER-BUILD-SPEC-2026-08.md#L2389-L2395) · August requirement — Roll a position and choose to keep, sell or use a bench alternative. Offer several replacement options after a sale.
  - [ ] [L2396-2400](MASTER-BUILD-SPEC-2026-08.md#L2396-L2400) · D27.2 / D27.4 — Repeat board and finance events, finish the team, simulate the season, grade the board goals and apply consequences.
  - [ ] [L2402-2405](MASTER-BUILD-SPEC-2026-08.md#L2402-L2405) · D80.1 — If cash ends below zero, select a position and complete an emergency sale that covers the shortfall.
  - [ ] [L2407-2409](MASTER-BUILD-SPEC-2026-08.md#L2407-L2409) · August requirement — Leave exactly one safe penalty card. Show distinct costs or consequences on the other outcomes.
- [ ] [80 · Stadium Tycoon / Sports Empire](MASTER-BUILD-SPEC-2026-08.md#L2413-L2442)
  - [ ] [L2415-2429](MASTER-BUILD-SPEC-2026-08.md#L2415-L2429) · August requirement — Combine club and academy management in Sports Empire. Retain all twelve areas, including sponsors, scouting, quests, packs and world progression.
  - [ ] [L2431-2439](MASTER-BUILD-SPEC-2026-08.md#L2431-L2439) · August requirement — Progress from club to city, region, country and world. Clearly label any optional futuristic expansion as fictional.
- [ ] [81 · Sports Empire idle loop](MASTER-BUILD-SPEC-2026-08.md#L2443-L2469)
  - [ ] [L2445-2452](MASTER-BUILD-SPEC-2026-08.md#L2445-L2452) · August requirement — Keep separate balances for money, gems, XP, reputation, fans, cards and materials.
  - [ ] [L2454-2462](MASTER-BUILD-SPEC-2026-08.md#L2454-L2462) · X082.2 / X082.6 / X082.8 — Combine scouting, training, upgrades, pack opening, matches, earned rewards, timers and world unlocks.
  - [ ] [L2464-2466](MASTER-BUILD-SPEC-2026-08.md#L2464-L2466) · August requirement — Allow mini-games to boost resources. Test progress over weeks of repeated play.
- [ ] [82 · Interactive sports arcade engine](MASTER-BUILD-SPEC-2026-08.md#L2470-L2495)
  - [ ] [L2472-2478](MASTER-BUILD-SPEC-2026-08.md#L2472-L2478) · X011.3 — Support mouse, keyboard and touch in the shared arcade engine, plus optional controller prompts.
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
  - [ ] [L2546-2549](MASTER-BUILD-SPEC-2026-08.md#L2546-L2549) · X045.5 — Cover field goals, punt aim, defensive coverage and choosing a running gap.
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
  - [ ] [L2628-2634](MASTER-BUILD-SPEC-2026-08.md#L2628-L2634) · D82.1 / D82.3 / X091.1 / X091.2 / X091.3 — Configure public and private rooms with codes, hosts, participants, teams and rules.
  - [ ] [L2636-2641](MASTER-BUILD-SPEC-2026-08.md#L2636-L2641) · August requirement — Let hosts choose the sport, era, roster, salary rules and trade restrictions.
  - [ ] [L2642-2646](MASTER-BUILD-SPEC-2026-08.md#L2642-L2646) · August requirement — Cover host controls for speed, injuries, transfers, difficulty and player cap.
  - [ ] [L2648-2649](MASTER-BUILD-SPEC-2026-08.md#L2648-L2649) · D82.2 / D82.4 / D82.5 — Support asynchronous play before adding live sessions.
- [ ] [91 · Cross-platform career pipeline](MASTER-BUILD-SPEC-2026-08.md#L2653-L2669)
  - [ ] [L2655-2660](MASTER-BUILD-SPEC-2026-08.md#L2655-L2660) · D78.6 — Carry a fictional college football athlete into the NFL with identity, statistics and awards intact.
  - [ ] [L2662-2664](MASTER-BUILD-SPEC-2026-08.md#L2662-L2664) · D78.6 — Preserve applicable college basketball paths into the NBA and WNBA and youth soccer into professional clubs.
  - [ ] [L2666](MASTER-BUILD-SPEC-2026-08.md#L2666) · D78.6 — Restrict invented transitions to fictional user careers. Keep real player histories factual.
- [ ] [92 · Game deprecation policy](MASTER-BUILD-SPEC-2026-08.md#L2670-L2689)
  - [ ] [L2672-2676](MASTER-BUILD-SPEC-2026-08.md#L2672-L2676) · August requirement — Assess Overrated or Underrated and Tier List for a rebuild or a documented retirement.
  - [ ] [L2678-2683](MASTER-BUILD-SPEC-2026-08.md#L2678-L2683) · August requirement — Record deprecation status, replacement, redirect and any needed history before removal.
  - [ ] [L2685-2686](MASTER-BUILD-SPEC-2026-08.md#L2685-L2686) · August requirement — Retain the Billion Dollar Game only with improvements to pacing, scoring and value.
- [ ] [93 · Home / game design system](MASTER-BUILD-SPEC-2026-08.md#L2690-L2712)
  - [ ] [L2692-2698](MASTER-BUILD-SPEC-2026-08.md#L2692-L2698) · August requirement — Show how to begin and what to accomplish. Minimize waiting and show readable feedback, score and progress in every game.
  - [ ] [L2699-2702](MASTER-BUILD-SPEC-2026-08.md#L2699-L2702) · X116.1 — Check restart, share, issue reporting and help on every applicable game route.
  - [ ] [L2704-2709](MASTER-BUILD-SPEC-2026-08.md#L2704-L2709) · August requirement — Remove unexplained mechanics, inconsistent controls, conflicting help systems and arbitrary layout changes across games.
- [ ] [94 · Performance](MASTER-BUILD-SPEC-2026-08.md#L2713-L2731)
  - [ ] [L2715-2719](MASTER-BUILD-SPEC-2026-08.md#L2715-L2719) · August requirement — Measure the first meaningful paint. Load engines on demand, keep unrelated games out of the initial home bundle and preload only likely next content.
  - [ ] [L2720-2724](MASTER-BUILD-SPEC-2026-08.md#L2720-L2724) · August requirement — Compress assets, cache stable data, use a CDN and batch API requests. Check that lists avoid a separate request for every item.
  - [ ] [L2726-2728](MASTER-BUILD-SPEC-2026-08.md#L2726-L2728) · X118.1 / X118.6 — Target stable 60 fps where practical. Reduce visual effects gracefully on slower devices while preserving outcomes.
- [ ] [95 · Mobile](MASTER-BUILD-SPEC-2026-08.md#L2732-L2748)
  - [ ] [L2734-2738](MASTER-BUILD-SPEC-2026-08.md#L2734-L2738) · D83.5 / D83.6 — Check text resizing and alternatives to dragging on portrait phones, useful landscape views, tablets and desktops.
  - [ ] [L2740-2744](MASTER-BUILD-SPEC-2026-08.md#L2740-L2744) · X011.6 / X011.8 — Keep targets large enough to tap and label every control. Critical actions must work without a keyboard or hover.
  - [ ] [L2745](MASTER-BUILD-SPEC-2026-08.md#L2745) · D07.1 / D07.6 — Keep row names and comparison controls available when tables scroll on narrow screens.
- [ ] [96 · Accessibility](MASTER-BUILD-SPEC-2026-08.md#L2749-L2766)
  - [ ] [L2751-2755](MASTER-BUILD-SPEC-2026-08.md#L2751-L2755) · X011.1 / X011.8 — Test keyboard navigation, visible focus, actual buttons and the names announced by a screen reader.
  - [ ] [L2756-2757](MASTER-BUILD-SPEC-2026-08.md#L2756-L2757) · D83.3 / X010.5 — Keep outcomes understandable without color or animation, including loading and answer feedback.
  - [ ] [L2758](MASTER-BUILD-SPEC-2026-08.md#L2758) · D07.2 / D07.6 — Announce column headers, sort direction and selection in comparison tables.
  - [ ] [L2759](MASTER-BUILD-SPEC-2026-08.md#L2759) · X011.8 — Check entry, backward and forward tabbing, Escape, the close button and focus after leaving each dialog.
  - [ ] [L2760-2761](MASTER-BUILD-SPEC-2026-08.md#L2760-L2761) · D83.4 / X010.5 — Check readable contrast in both themes and equivalent text for important sound or video.
  - [ ] [L2763](MASTER-BUILD-SPEC-2026-08.md#L2763) · D83.3 — When motion is reduced, leave the result, next action and all timing choices available.
- [ ] [97 · Animation system](MASTER-BUILD-SPEC-2026-08.md#L2767-L2788)
  - [ ] [L2769-2775](MASTER-BUILD-SPEC-2026-08.md#L2769-L2775) · August requirement — Use shared motion states for idle, hover, selection, success, failure and reveals.
  - [ ] [L2776-2781](MASTER-BUILD-SPEC-2026-08.md#L2776-L2781) · X082.2 / X082.3 — Include celebrations, injuries, warnings, level changes, trophies and skippable pack reveals.
  - [ ] [L2783-2785](MASTER-BUILD-SPEC-2026-08.md#L2783-L2785) · August requirement — Use consistent visual cues and reserve motion for meaningful feedback.
- [ ] [98 · Card art system](MASTER-BUILD-SPEC-2026-08.md#L2789-L2817)
  - [ ] [L2791-2797](MASTER-BUILD-SPEC-2026-08.md#L2791-L2797) · X080.2 — Retain distinct base, rare, epic, legendary, historical and special event templates.
  - [ ] [L2799-2806](MASTER-BUILD-SPEC-2026-08.md#L2799-L2806) · X080.7 — Show player, position, rating, sport, season, team and card type when comparing editions.
  - [ ] [L2808-2812](MASTER-BUILD-SPEC-2026-08.md#L2808-L2812) · X082.2 / X082.3 — Support earned pack opening, reveal, rarity glow and walkout presentation, including the option to skip.
  - [ ] [L2814](MASTER-BUILD-SPEC-2026-08.md#L2814) · August requirement — Use original card artwork and authorized branding. Avoid unlicensed official designs and logos.
- [ ] [99 · Sports Bingo + Draft + Cards shared data](MASTER-BUILD-SPEC-2026-08.md#L2818-L2833)
  - [ ] [L2820-2826](MASTER-BUILD-SPEC-2026-08.md#L2820-L2826) · X080.2 / X080.7 — Link card editions to canonical player IDs, season, sport and team.
  - [ ] [L2827-2830](MASTER-BUILD-SPEC-2026-08.md#L2827-L2830) · August requirement — Store rating and rarity on the card. Reuse the player database across Bingo, Draft and Cards.
- [ ] [100 · News engine](MASTER-BUILD-SPEC-2026-08.md#L2834-L2856)
  - [ ] [L2836-2842](MASTER-BUILD-SPEC-2026-08.md#L2836-L2842) · D45.3 — Keep each headline and story connected to event time, sentiment, importance and relevant entities.
  - [ ] [L2844-2848](MASTER-BUILD-SPEC-2026-08.md#L2844-L2848) · D45.3 — Test stories from simulated action, transfers, injuries and broken records.
  - [ ] [L2849-2853](MASTER-BUILD-SPEC-2026-08.md#L2849-L2853) · D45.3 / D45.4 — Include upsets, trophies and coaching changes. Verify facts against the actual events.
- [ ] [101 · Social layer](MASTER-BUILD-SPEC-2026-08.md#L2857-L2878)
  - [ ] [L2859-2864](MASTER-BUILD-SPEC-2026-08.md#L2859-L2864) · August requirement — Keep friends, follows, rivalries, direct challenges and weekly competitions as separate social features.
  - [ ] [L2865-2868](MASTER-BUILD-SPEC-2026-08.md#L2865-L2868) · D82.1 / D45.1 — Preserve private leagues, seasonal rankings and both team and sport fandom.
  - [ ] [L2870-2875](MASTER-BUILD-SPEC-2026-08.md#L2870-L2875) · X115.1 — Show recent scores, streak, strong sports, achievements and shared games within friend visibility settings.
- [ ] [102 · Share cards](MASTER-BUILD-SPEC-2026-08.md#L2879-L2899)
  - [ ] [L2881-2888](MASTER-BUILD-SPEC-2026-08.md#L2881-L2888) · D75.6 — Produce visual results for each shareable game. Check brand, game, score, percentile and streak against the Stat Line example.
  - [ ] [L2890-2894](MASTER-BUILD-SPEC-2026-08.md#L2890-L2894) · August requirement — Test copy, native sharing, social links and messages.
  - [ ] [L2896](MASTER-BUILD-SPEC-2026-08.md#L2896) · X115.1 — Exclude email and private details from the rendered card and its public payload.
- [ ] [103 · Daily game engine](MASTER-BUILD-SPEC-2026-08.md#L2900-L2919)
  - [ ] [L2902-2907](MASTER-BUILD-SPEC-2026-08.md#L2902-L2907) · D77.1 — Serve one dated daily per game with the puzzle identity and seed determined by the server.
  - [ ] [L2908-2914](MASTER-BUILD-SPEC-2026-08.md#L2908-L2914) · D77.1 / D77.5 — Enforce score and attempt limits across refreshes, local clock changes and repeated submissions.
  - [ ] [L2916](MASTER-BUILD-SPEC-2026-08.md#L2916) · D77.2 / D77.3 — Keep unlimited practice separate where applicable.
- [ ] [104 · Global leaderboard](MASTER-BUILD-SPEC-2026-08.md#L2920-L2945)
  - [ ] [L2922-2927](MASTER-BUILD-SPEC-2026-08.md#L2922-L2927) · August requirement — Provide daily, weekly, monthly, season and all-time rankings.
  - [ ] [L2929-2933](MASTER-BUILD-SPEC-2026-08.md#L2929-L2933) · X115.1 — Offer world, sport and friend filters. Limit regional views to safe and useful breakdowns.
  - [ ] [L2935-2940](MASTER-BUILD-SPEC-2026-08.md#L2935-L2940) · August requirement — Display avatar, safe username, rank, score and trend.
  - [ ] [L2942](MASTER-BUILD-SPEC-2026-08.md#L2942) · August requirement — Normalize contributions from long simulations so play time alone cannot dominate.
- [ ] [105 · Point system](MASTER-BUILD-SPEC-2026-08.md#L2946-L2978)
  - [ ] [L2948-2955](MASTER-BUILD-SPEC-2026-08.md#L2948-L2955) · August requirement — Apply game-specific scoring. Reward rarity in Grid and accuracy plus time in Connections.
  - [ ] [L2957-2961](MASTER-BUILD-SPEC-2026-08.md#L2957-L2961) · August requirement — Score Higher or Lower by streak and difficulty and Stat Line by target distance.
  - [ ] [L2963-2967](MASTER-BUILD-SPEC-2026-08.md#L2963-L2967) · August requirement — Grade Draft on roster quality and Front Office on capped season achievements.
  - [ ] [L2969-2975](MASTER-BUILD-SPEC-2026-08.md#L2969-L2975) · August requirement — Reward Career accomplishments and Arcade performance. Bound each game's global contribution.
- [ ] [106 · Sport-specific difficulty](MASTER-BUILD-SPEC-2026-08.md#L2979-L2993)
  - [ ] [L2981-2985](MASTER-BUILD-SPEC-2026-08.md#L2981-L2985) · D77.3 / X001.5 — Consider the era, player popularity, unusual statistics and confidence in the data when estimating difficulty.
  - [ ] [L2986-2990](MASTER-BUILD-SPEC-2026-08.md#L2986-L2990) · D77.3 / X001.5 / X108.8 — Account for the number of correct answers, uncertain positions and previous performance. Randomness alone cannot set difficulty.
- [ ] [107 · Quality control for puzzles](MASTER-BUILD-SPEC-2026-08.md#L2994-L3010)
  - [ ] [L2996-3000](MASTER-BUILD-SPEC-2026-08.md#L2996-L3000) · D78.5 / X108.8 / X109.8 — Validate entities, rules and uniqueness before publication. For a question about a career record, another tied season cannot be a distractor.
  - [ ] [L3001-3004](MASTER-BUILD-SPEC-2026-08.md#L3001-L3004) · August requirement — Confirm difficulty and scoring, then require a successful quality review before publication.
  - [ ] [L3005](MASTER-BUILD-SPEC-2026-08.md#L3005) · X116.1 / X116.3 — Track player reports after a puzzle appears, including disputes about its definition and data edition.
  - [ ] [L3007](MASTER-BUILD-SPEC-2026-08.md#L3007) · August requirement — Keep failed candidates out of the published pool.
- [ ] [108 · Who Am I / Rodri-type data bugs](MASTER-BUILD-SPEC-2026-08.md#L3011-L3024)
  - [ ] [L3013-3015](MASTER-BUILD-SPEC-2026-08.md#L3013-L3015) · X108.5 — Reject age zero. Distinguish an explicitly recorded zero valuation from an unknown or missing amount.
  - [ ] [L3016-3021](MASTER-BUILD-SPEC-2026-08.md#L3016-L3021) · August requirement — Check the team, sport and position. Supply an image fallback and show missing information honestly when a record is invalid.
- [ ] [109 · Footle / Career Quiz / Higher-Lower / Connections pools](MASTER-BUILD-SPEC-2026-08.md#L3025-L3038)
  - [ ] [L3027-3031](MASTER-BUILD-SPEC-2026-08.md#L3027-L3031) · August requirement — Maintain a shared generator with current and historical editions for Footle, Career Quiz, Higher-Lower and Connections. Keep the edition visible.
  - [ ] [L3032-3035](MASTER-BUILD-SPEC-2026-08.md#L3032-L3035) · D77.3 / X109.7 — Deduplicate new puzzles, track difficulty distribution, refresh each season and expand the available pool.
- [ ] [110 · Career Ladder](MASTER-BUILD-SPEC-2026-08.md#L3039-L3048)
  - [ ] [L3041](MASTER-BUILD-SPEC-2026-08.md#L3041) · August requirement — Display the appropriate country flag beside each club on Career Ladder.
  - [ ] [L3043-3045](MASTER-BUILD-SPEC-2026-08.md#L3043-L3045) · August requirement — Keep enough distinct Career Ladder players to limit short-term repeats.
- [ ] [111 · Missing XI](MASTER-BUILD-SPEC-2026-08.md#L3049-L3060)
  - [ ] [L3051-3055](MASTER-BUILD-SPEC-2026-08.md#L3051-L3055) · August requirement — In Missing XI show both team flags, appropriate club colors and verified positions. Keep player markers legible and separate.
  - [ ] [L3057](MASTER-BUILD-SPEC-2026-08.md#L3057) · August requirement — Expand Missing XI with additional validated lineups.
- [ ] [112 · Clue Auction / Alphabet Sprint / Bingo](MASTER-BUILD-SPEC-2026-08.md#L3061-L3077)
  - [ ] [L3063-3067](MASTER-BUILD-SPEC-2026-08.md#L3063-L3067) · D73.1 / X107.2 — For Clue Auction, Alphabet Sprint and Bingo, expand content, define the rules, show examples and test answer validation.
  - [ ] [L3068-3070](MASTER-BUILD-SPEC-2026-08.md#L3068-L3070) · August requirement — Check difficulty, time limits and the scoring formula separately in all three games.
  - [ ] [L3072-3074](MASTER-BUILD-SPEC-2026-08.md#L3072-L3074) · D74.3 / X107.2 / X107.6 — Tell players when Alphabet Sprint requires the full name. Accept spelling variants only under the selected normalization rules.
- [ ] [113 · Fantasy Draft UX](MASTER-BUILD-SPEC-2026-08.md#L3078-L3098)
  - [ ] [L3080-3082](MASTER-BUILD-SPEC-2026-08.md#L3080-L3082) · August requirement — Keep the draft roster visible alongside a compact player list without long page scrolling.
  - [ ] [L3083-3086](MASTER-BUILD-SPEC-2026-08.md#L3083-L3086) · X005.1 / X005.2 / D07.2 — Verify general filters, position filters, player search and ordering work together during the draft.
  - [ ] [L3087-3088](MASTER-BUILD-SPEC-2026-08.md#L3087-L3088) · X110.4 / X110.6 — Show remaining money and pick order as picks change hands.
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
  - [ ] [L3140-3145](MASTER-BUILD-SPEC-2026-08.md#L3140-L3145) · D03.1 / X113.7 — Verify that a saved era retains its data, rules, squads and league membership together.
  - [ ] [L3146-3149](MASTER-BUILD-SPEC-2026-08.md#L3146-L3149) · D03.1 — Check historical competitions, available transfers, managers and ratings against the selected season.
  - [ ] [L3151](MASTER-BUILD-SPEC-2026-08.md#L3151) · D03.1 — Load a 2005 save after refreshing the live 2026 database. Its squads, competitions and rules must stay in 2005.
- [ ] [118 · Real-time data vs simulation data](MASTER-BUILD-SPEC-2026-08.md#L3155-L3170)
  - [ ] [L3157-3167](MASTER-BUILD-SPEC-2026-08.md#L3157-L3167) · August requirement — Keep live events, the fictional simulated world and archived history distinct. Check the source shown for each fact.
- [ ] [119 · Legal / rights safeguards](MASTER-BUILD-SPEC-2026-08.md#L3171-L3190)
  - [ ] [L3173-3177](MASTER-BUILD-SPEC-2026-08.md#L3173-L3177) · X004.6 — Record sources, permission or lawful basis for data and assets. Track risk reduction without promising legal immunity.
  - [ ] [L3178-3180](MASTER-BUILD-SPEC-2026-08.md#L3178-L3180) · August requirement — Check independence statements, league disclaimers and rights to each athlete likeness.
  - [ ] [L3181-3183](MASTER-BUILD-SPEC-2026-08.md#L3181-L3183) · August requirement — Review code, interface, branding and artwork for originality.
  - [ ] [L3184-3185](MASTER-BUILD-SPEC-2026-08.md#L3184-L3185) · August requirement — Review for defamatory claims and consult legal counsel about commercial expansion when appropriate.
  - [ ] [L3187](MASTER-BUILD-SPEC-2026-08.md#L3187) · X113.1 — Distinguish generated athletes and fictional player personas from real people.
- [ ] [120 · Player likeness / avatar strategy](MASTER-BUILD-SPEC-2026-08.md#L3191-L3202)
  - [ ] [L3193-3197](MASTER-BUILD-SPEC-2026-08.md#L3193-L3197) · August requirement — Prefer stylized fictional avatars, licensed or public domain imagery and original interface design. Verify rights for each asset.
  - [ ] [L3199](MASTER-BUILD-SPEC-2026-08.md#L3199) · August requirement — Avoid implying an athlete endorses the site.
- [ ] [121 · AI usage policy](MASTER-BUILD-SPEC-2026-08.md#L3203-L3225)
  - [ ] [L3205-3209](MASTER-BUILD-SPEC-2026-08.md#L3205-L3209) · August requirement — Allow assisted code, draft copy, news based on verified facts and puzzle generation.
  - [ ] [L3210-3212](MASTER-BUILD-SPEC-2026-08.md#L3210-L3212) · August requirement — Allow assistance with quality checks, data conflicts and moderation.
  - [ ] [L3214-3222](MASTER-BUILD-SPEC-2026-08.md#L3214-L3222) · August requirement — Use deterministic sources for scores, player identities, official statistics, current teams, historical rules and match outcomes. Keep generated copy out of adjudication.
- [ ] [122 · Admin console](MASTER-BUILD-SPEC-2026-08.md#L3226-L3244)
  - [ ] [L3228-3229](MASTER-BUILD-SPEC-2026-08.md#L3228-L3229) · X116.5 / X116.6 — Review all reports, including closed reports and linked duplicates, in the admin console.
  - [ ] [L3230-3231](MASTER-BUILD-SPEC-2026-08.md#L3230-L3231) · August requirement — Give authorized staff separate user and username review tools.
  - [ ] [L3232-3233](MASTER-BUILD-SPEC-2026-08.md#L3232-L3233) · August requirement — Inspect the game registry and puzzle pool in the admin console.
  - [ ] [L3234-3235](MASTER-BUILD-SPEC-2026-08.md#L3234-L3235) · August requirement — Review data errors and leaderboard anomalies. Retain the daily anomaly count in D142.
  - [ ] [L3236](MASTER-BUILD-SPEC-2026-08.md#L3236) · X115.5 / X115.7 / X115.8 — Route flagged content to moderators and retain a decision and review path.
  - [ ] [L3237-3240](MASTER-BUILD-SPEC-2026-08.md#L3237-L3240) · August requirement — Show source, refresh and live ticker status, with drill-down into failed imports. See D144 for the import totals.
  - [ ] [L3241](MASTER-BUILD-SPEC-2026-08.md#L3241) · August requirement — Provide an owner analytics view. Retain all four breakdowns in D142 through D145.
- [ ] [123 · Report issue admin workflow](MASTER-BUILD-SPEC-2026-08.md#L3245-L3270)
  - [ ] [L3247-3254](MASTER-BUILD-SPEC-2026-08.md#L3247-L3254) · X116.5 / X116.6 / X116.8 — Retain all seven statuses. Reopening is an event and must not replace any status.
  - [ ] [L3256-3260](MASTER-BUILD-SPEC-2026-08.md#L3256-L3260) · X116.5 — Retain four priority levels and the unranked filter.
  - [ ] [L3262-3267](MASTER-BUILD-SPEC-2026-08.md#L3262-L3267) · X116.5 — Keep score, leaderboard, save, security and total failure examples visible at triage.
- [ ] [124 · Testing strategy](MASTER-BUILD-SPEC-2026-08.md#L3271-L3293)
  - [ ] [L3273-3278](MASTER-BUILD-SPEC-2026-08.md#L3273-L3278) · August requirement — Cover the rules and calculations of every major system with unit tests. Exercise the database, API and game submission together.
  - [ ] [L3280-3284](MASTER-BUILD-SPEC-2026-08.md#L3280-L3284) · August requirement — Run complete player journeys and compare the rendered screens for visual regressions.
  - [ ] [L3286-3290](MASTER-BUILD-SPEC-2026-08.md#L3286-L3290) · August requirement — Validate sports records. Load test ticker updates and leaderboard queries.
- [ ] [125 · Core acceptance tests](MASTER-BUILD-SPEC-2026-08.md#L3294-L3333)
  - [ ] [L3296-3301](MASTER-BUILD-SPEC-2026-08.md#L3296-L3301) · D77.6 / D79.6 — Reconcile the profile streak, badges, recent games, best scores and world rank against recorded play.
  - [ ] [L3303-3307](MASTER-BUILD-SPEC-2026-08.md#L3303-L3307) · August requirement — Check duplicate points, safe display names, ordering and the daily leaderboard reset.
  - [ ] [L3309-3313](MASTER-BUILD-SPEC-2026-08.md#L3309-L3313) · August requirement — Follow the same ticker event through upcoming, live updates and the final result. Check stale data.
  - [ ] [L3315-3320](MASTER-BUILD-SPEC-2026-08.md#L3315-L3320) · X117.4 / D84.5 — Save, log out, sign in on another device and recover the entire same world without corruption.
  - [ ] [L3322-3325](MASTER-BUILD-SPEC-2026-08.md#L3322-L3325) · D34.6 — In Club Manager complete a transfer and player contract, hire a staff member and dismiss one.
  - [ ] [L3326-3330](MASTER-BUILD-SPEC-2026-08.md#L3326-L3330) · D27.2 / D43.1 / X032.2 — Verify the board objective, fan reaction, facility upgrade, competition table and historical rules in the resulting world.
- [ ] [126 · Performance acceptance](MASTER-BUILD-SPEC-2026-08.md#L3334-L3346)
  - [ ] [L3336-3339](MASTER-BUILD-SPEC-2026-08.md#L3336-L3339) · August requirement — Time critical pages, keep input responsive and load heavy engines only when needed.
  - [ ] [L3340-3343](MASTER-BUILD-SPEC-2026-08.md#L3340-L3343) · August requirement — Give immediate loading feedback and real progress through each unavoidable delay. Check for blank screens.
- [ ] [127 · Error handling](MASTER-BUILD-SPEC-2026-08.md#L3347-L3365)
  - [ ] [L3349-3351](MASTER-BUILD-SPEC-2026-08.md#L3349-L3351) · X012.3 — Return a safe error reference. Keep stack traces and database messages private.
  - [ ] [L3352-3356](MASTER-BUILD-SPEC-2026-08.md#L3352-L3356) · August requirement — Provide useful fallback text when fields are absent or invalid. Check for invalid numbers, zero ages and missing players.
  - [ ] [L3358-3360](MASTER-BUILD-SPEC-2026-08.md#L3358-L3360) · X012.1 / X012.2 — Only confirm saved progress when a valid copy is known to exist. Distinguish memory-only play from a successful save.
  - [ ] [L3362](MASTER-BUILD-SPEC-2026-08.md#L3362) · X012.3 — Keep diagnostic logs private and let support match a reference to the corresponding failure.
- [ ] [128 · Save system](MASTER-BUILD-SPEC-2026-08.md#L3366-L3383)
  - [ ] [L3368-3371](MASTER-BUILD-SPEC-2026-08.md#L3368-L3371) · D01.3 / X012.1 / D84.6 — Check manual and automatic saves separately. Show the last successful write per slot even when a newer write fails.
  - [ ] [L3372-3375](MASTER-BUILD-SPEC-2026-08.md#L3372-L3375) · D84.5 / X117.1 / X117.4 — Check cloud and local copies independently. Preserve version information through recovery and migration.
  - [ ] [L3377-3380](MASTER-BUILD-SPEC-2026-08.md#L3377-L3380) · X117.1 / X117.3 / D84.3 — Run versioned migrations on a copy. Leave the prior version available if conversion fails.
- [ ] [129 · Offline / connection resilience](MASTER-BUILD-SPEC-2026-08.md#L3384-L3397)
  - [ ] [L3386-3390](MASTER-BUILD-SPEC-2026-08.md#L3386-L3390) · X012.8 / X012.7 — For short games, cache the puzzle, limit offline play to safe actions, queue results and reconcile conflicts on the server.
  - [ ] [L3392-3394](MASTER-BUILD-SPEC-2026-08.md#L3392-L3394) · X012.8 — Surface live connection state and prevent double submission after reconnection.
- [ ] [130 · Security](MASTER-BUILD-SPEC-2026-08.md#L3398-L3419)
  - [ ] [L3400-3406](MASTER-BUILD-SPEC-2026-08.md#L3400-L3406) · August requirement — Protect identifiers, administrative routes, submissions, email, authentication and user saves from unauthorized access.
  - [ ] [L3408-3416](MASTER-BUILD-SPEC-2026-08.md#L3408-L3416) · August requirement — Check scores, usernames, leaderboard points, card ownership, balances and achievements on the server before accepting them.
- [ ] [131 · Anti-cheat](MASTER-BUILD-SPEC-2026-08.md#L3420-L3434)
  - [ ] [L3422-3428](MASTER-BUILD-SPEC-2026-08.md#L3422-L3428) · August requirement — Flag implausible time or score, repeated submissions, altered timestamps, client changes and extra attempts at a daily puzzle.
  - [ ] [L3430-3431](MASTER-BUILD-SPEC-2026-08.md#L3430-L3431) · X115.7 — Route suspicious activity to review. No single signal can justify an automatic ban.
- [ ] [132 · Virtual economy](MASTER-BUILD-SPEC-2026-08.md#L3435-L3454)
  - [ ] [L3437-3441](MASTER-BUILD-SPEC-2026-08.md#L3437-L3441) · August requirement — Limit virtual currency uses to cosmetics, packs, upgrades and idle resources.
  - [ ] [L3443-3451](MASTER-BUILD-SPEC-2026-08.md#L3443-L3451) · August requirement — Track earning and spending of coins, gems, XP and reputation. Check long saves for unbounded inflation.
- [ ] [133 · No pay-to-win core leaderboard](MASTER-BUILD-SPEC-2026-08.md#L3455-L3470)
  - [ ] [L3457-3460](MASTER-BUILD-SPEC-2026-08.md#L3457-L3460) · August requirement — Verify payments cannot award leaderboard points, championships or correct answers directly.
  - [ ] [L3462-3467](MASTER-BUILD-SPEC-2026-08.md#L3462-L3467) · August requirement — Keep premium options for ad removal, cosmetics, enhanced statistics, extra saves and profile customization.
- [ ] [134 · Social challenges](MASTER-BUILD-SPEC-2026-08.md#L3471-L3486)
  - [ ] [L3473-3478](MASTER-BUILD-SPEC-2026-08.md#L3473-L3478) · X114.2 — Target a game or puzzle, score or time and a particular friend.
  - [ ] [L3480-3483](MASTER-BUILD-SPEC-2026-08.md#L3480-L3483) · August requirement — Support asynchronous, timed and first-to-finish challenges.
- [ ] [135 · Private leagues](MASTER-BUILD-SPEC-2026-08.md#L3487-L3507)
  - [ ] [L3489-3495](MASTER-BUILD-SPEC-2026-08.md#L3489-L3495) · August requirement — Let the host set a league name, sport, season, teams, rules and manager count.
  - [ ] [L3497](MASTER-BUILD-SPEC-2026-08.md#L3497) · D82.1 — Join a private league by invitation code.
  - [ ] [L3499-3504](MASTER-BUILD-SPEC-2026-08.md#L3499-L3504) · August requirement — Show each user manager alongside wins, losses, points and trophies in private standings.
- [ ] [136 · Seasonal platform](MASTER-BUILD-SPEC-2026-08.md#L3508-L3524)
  - [ ] [L3510-3514](MASTER-BUILD-SPEC-2026-08.md#L3510-L3514) · X090.1 — Run named DoUKnowBall seasons with global and sport-specific rankings.
  - [ ] [L3515-3519](MASTER-BUILD-SPEC-2026-08.md#L3515-L3519) · August requirement — Include awards, special games, events, achievements and Hall of Fame entries in each season.
  - [ ] [L3521](MASTER-BUILD-SPEC-2026-08.md#L3521) · X090.7 — Preserve past seasons and finishes after a restart.
- [ ] [137 · DoUKnowBall Hall of Fame](MASTER-BUILD-SPEC-2026-08.md#L3525-L3539)
  - [ ] [L3527-3531](MASTER-BUILD-SPEC-2026-08.md#L3527-L3531) · D77.6 — Keep permanent site records for points, longest streak, wins and championships. A personal streak calendar alone does not establish the site record.
  - [ ] [L3532-3533](MASTER-BUILD-SPEC-2026-08.md#L3532-L3533) · D79.2 — Judge the best dynasty and the best playing career separately. Keep the result and the achievements that earned it.
  - [ ] [L3534-3536](MASTER-BUILD-SPEC-2026-08.md#L3534-L3536) · August requirement — Retain records for rarest answers, most games played and most sports mastered. Count each across the appropriate games.
- [ ] [138 · Daily social event](MASTER-BUILD-SPEC-2026-08.md#L3540-L3553)
  - [ ] [L3542-3544](MASTER-BUILD-SPEC-2026-08.md#L3542-L3544) · D02.5 / D77.1 — List today’s puzzles and show global participation. Keep dated rounds distinct from practice.
  - [ ] [L3545-3550](MASTER-BUILD-SPEC-2026-08.md#L3545-L3550) · D80.6 — Calculate median, highest score and global percentile from the same eligible results. Show the actual share beaten on the result screen, including ties.
- [ ] [139 · Mixed sports modes](MASTER-BUILD-SPEC-2026-08.md#L3554-L3573)
  - [ ] [L3556-3558](MASTER-BUILD-SPEC-2026-08.md#L3556-L3558) · August requirement — Sports Survival draws a random sport for each round. A survival run spans multiple sports.
  - [ ] [L3560-3562](MASTER-BUILD-SPEC-2026-08.md#L3560-L3562) · August requirement — Sports Roulette spins for sport, game, era and difficulty in that order. Every combination must start a playable round.
  - [ ] [L3564-3566](MASTER-BUILD-SPEC-2026-08.md#L3564-L3566) · D80.6 — Against the World offers a common challenge and reports the player’s global percentile.
  - [ ] [L3568-3570](MASTER-BUILD-SPEC-2026-08.md#L3568-L3570) · August requirement — Sports Battle Royale eliminates participants across rounds. Preserve the remaining field between rounds.
- [ ] [140 · New game idea: Deadline Day](MASTER-BUILD-SPEC-2026-08.md#L3574-L3586)
  - [ ] [L3576-3581](MASTER-BUILD-SPEC-2026-08.md#L3576-L3581) · D34.1 / D34.6 / D35.1 / D37.6 — Keep Deadline Day as a standalone timed game. Allow sales, purchases, loans, extensions and negotiation within the window.
  - [ ] [L3583](MASTER-BUILD-SPEC-2026-08.md#L3583) · D38.6 / X007.4 — Trigger events against the active clock. Recheck whether the deal can close when the market runs out of time.
- [ ] [141 · New game idea: Trade Machine](MASTER-BUILD-SPEC-2026-08.md#L3587-L3600)
  - [ ] [L3589-3593](MASTER-BUILD-SPEC-2026-08.md#L3589-L3593) · D32.1 / D32.5 / D37.5 — In Trade Machine let the player propose a trade. Grade each side on cap legality and fit, including the assets each side sends.
  - [ ] [L3594-3595](MASTER-BUILD-SPEC-2026-08.md#L3594-L3595) · D33.2 / D33.4 — Grade future draft value and risk separately. Recalculate both when picks or protections change.
  - [ ] [L3597](MASTER-BUILD-SPEC-2026-08.md#L3597) · August requirement — Derive every explanatory comment from the deterministic trade evaluation. The same proposal in the same world must keep its grades.
- [ ] [142 · New game idea: Draft Steal](MASTER-BUILD-SPEC-2026-08.md#L3601-L3608)
  - [ ] [L3603-3605](MASTER-BUILD-SPEC-2026-08.md#L3603-L3605) · D29.4 / D30.1 — Draft Steal follows an overlooked prospect for five to ten years. Judge the actual career against the initial draft assessment.
- [ ] [143 · New game idea: Manager Hot Seat](MASTER-BUILD-SPEC-2026-08.md#L3609-L3619)
  - [ ] [L3611-3616](MASTER-BUILD-SPEC-2026-08.md#L3611-L3616) · D27.4 — In Manager Hot Seat track board confidence, fan confidence and player morale separately. Check that a poor run can trigger dismissal.
- [ ] [144 · New game idea: Contract Chaos](MASTER-BUILD-SPEC-2026-08.md#L3620-L3631)
  - [ ] [L3622-3625](MASTER-BUILD-SPEC-2026-08.md#L3622-L3625) · X023.1 / X023.2 / X023.4 / X023.5 — Contract Chaos compares competing offers on money, role and location. Retain all three even when one club offers the highest pay.
  - [ ] [L3626-3628](MASTER-BUILD-SPEC-2026-08.md#L3626-L3628) · August requirement — Compare trophy prospects, club stability and playing time as separate reasons to accept an offer.
- [ ] [145 · New game idea: Scout Combine](MASTER-BUILD-SPEC-2026-08.md#L3632-L3644)
  - [ ] [L3634-3641](MASTER-BUILD-SPEC-2026-08.md#L3634-L3641) · D30.3 — In Scout Combine test fictional prospects, estimate current and potential ability as well as physical and technical skills, then reveal the actual ratings.
- [ ] [146 · New game idea: Franchise Rescue](MASTER-BUILD-SPEC-2026-08.md#L3645-L3652)
  - [ ] [L3647-3649](MASTER-BUILD-SPEC-2026-08.md#L3647-L3649) · D80.3 — Franchise Rescue starts with the worst team. Keep a fixed deadline and test survival at, above and below the required wins.
- [ ] [147 · New game idea: Dynasty Killer](MASTER-BUILD-SPEC-2026-08.md#L3653-L3658)
  - [ ] [L3655](MASTER-BUILD-SPEC-2026-08.md#L3655) · August requirement — Dynasty Killer starts with a champion. Check whether the player can keep winning after the title roster turns over.
- [ ] [148 · New game idea: Sports Court](MASTER-BUILD-SPEC-2026-08.md#L3659-L3669)
  - [ ] [L3661-3664](MASTER-BUILD-SPEC-2026-08.md#L3661-L3664) · D67.1 / D67.6 — Sports Court presents evidence from a fictional management crisis. Different responses affect reputation.
  - [ ] [L3666](MASTER-BUILD-SPEC-2026-08.md#L3666) · August requirement — Keep real people out of fictional allegations in Sports Court.
- [ ] [149 · New game idea: Owner Mode](MASTER-BUILD-SPEC-2026-08.md#L3670-L3681)
  - [ ] [L3672-3676](MASTER-BUILD-SPEC-2026-08.md#L3672-L3676) · D28.2 / D28.3 / D28.5 / D28.6 — Owner Mode covers the club, its manager, facilities and finances. Review cash after appointments and construction.
  - [ ] [L3677-3678](MASTER-BUILD-SPEC-2026-08.md#L3677-L3678) · D28.4 — Give the owner separate control of club philosophy and brand. Sponsorship is only one part of the brand.
- [ ] [150 · New game idea: Sports Media](MASTER-BUILD-SPEC-2026-08.md#L3682-L3688)
  - [ ] [L3684-3685](MASTER-BUILD-SPEC-2026-08.md#L3684-L3685) · August requirement — In Sports Media choose predictions, headlines and ratings. Compare them with what happens in the simulated world.
- [ ] [151 · New game idea: Career Rescue](MASTER-BUILD-SPEC-2026-08.md#L3689-L3694)
  - [ ] [L3691](MASTER-BUILD-SPEC-2026-08.md#L3691) · August requirement — Career Rescue starts with a fictional athlete in decline. Give the player a chance to recover.
- [ ] [152 · Game discovery / recommendation engine](MASTER-BUILD-SPEC-2026-08.md#L3695-L3714)
  - [ ] [L3697-3702](MASTER-BUILD-SPEC-2026-08.md#L3697-L3702) · X001.4 — When preferences and activity are available, use favorite sports, games played, success by difficulty, completions and session length to rank suggestions.
  - [ ] [L3704-3711](MASTER-BUILD-SPEC-2026-08.md#L3704-L3711) · D02.6 / X002.4 — Include similar, new, deeper, easier and competitive options. Verify that the list also offers games the player has never tried.
- [ ] [153 · Homepage personalization](MASTER-BUILD-SPEC-2026-08.md#L3715-L3729)
  - [ ] [L3717-3718](MASTER-BUILD-SPEC-2026-08.md#L3717-L3718) · D77.1 / D01.1 — For guests, show popular, daily and live choices. Retain direct access to any local careers.
  - [ ] [L3720-3726](MASTER-BUILD-SPEC-2026-08.md#L3720-L3726) · D01.1 / X001.4 / D77.6 / X003.6 — For signed-in players check Continue, favorite sports, friends, streak, recommendations and saved careers independently.
- [ ] [154 · Data refresh pipeline](MASTER-BUILD-SPEC-2026-08.md#L3730-L3748)
  - [ ] [L3732-3737](MASTER-BUILD-SPEC-2026-08.md#L3732-L3737) · August requirement — Refresh schedules, rosters, standings, player status and historic records independently for every sport.
  - [ ] [L3739-3745](MASTER-BUILD-SPEC-2026-08.md#L3739-L3745) · August requirement — Record items fetched, changed, rejected and verified. Keep evidence of prior values and their replacement on refresh.
- [ ] [155 · Historical football database](MASTER-BUILD-SPEC-2026-08.md#L3749-L3766)
  - [ ] [L3751-3757](MASTER-BUILD-SPEC-2026-08.md#L3751-L3757) · D05.6 / X113.7 — For each football season, cross-check clubs, leagues, competitions, managers, rosters and player histories.
  - [ ] [L3758-3763](MASTER-BUILD-SPEC-2026-08.md#L3758-L3763) · D03.1 / D43.5 — Check competition format, qualification, transfers and ratings against that season. Reject contradictory historical entries.
- [ ] [156 · Current sports database](MASTER-BUILD-SPEC-2026-08.md#L3767-L3779)
  - [ ] [L3769-3773](MASTER-BUILD-SPEC-2026-08.md#L3769-L3773) · August requirement — Verify the current schedule, roster, table and player statistics against the same competition and season.
  - [ ] [L3774-3776](MASTER-BUILD-SPEC-2026-08.md#L3774-L3776) · August requirement — Keep transaction dates and competition context. Display real injury updates only for supported sources.
- [ ] [157 · Scheduling](MASTER-BUILD-SPEC-2026-08.md#L3780-L3792)
  - [ ] [L3782-3784](MASTER-BUILD-SPEC-2026-08.md#L3782-L3784) · D77.1 — Use the server clock to assign the Daily round. A change of browser time zone must not grant a second scored attempt.
  - [ ] [L3786-3789](MASTER-BUILD-SPEC-2026-08.md#L3786-L3789) · D77.5 — Publish the reset time, time zone and grace period. Check a round that starts before the boundary and ends after it.
- [ ] [158 · Observability](MASTER-BUILD-SPEC-2026-08.md#L3793-L3812)
  - [ ] [L3795-3800](MASTER-BUILD-SPEC-2026-08.md#L3795-L3800) · August requirement — Monitor page and API errors, import failures, game crashes and failed saves. Distinguish frequency from the number of reports.
  - [ ] [L3801-3804](MASTER-BUILD-SPEC-2026-08.md#L3801-L3804) · August requirement — Monitor stale ticker data, slow pages, unusual scores and report volume.
  - [ ] [L3806-3809](MASTER-BUILD-SPEC-2026-08.md#L3806-L3809) · August requirement — Test alerts for critical incidents, a widespread game outage and a data mismatch separately.
- [ ] [159 · Release process](MASTER-BUILD-SPEC-2026-08.md#L3813-L3832)
  - [ ] [L3815-3821](MASTER-BUILD-SPEC-2026-08.md#L3815-L3821) · X116.7 / D83.3 / D83.4 / D83.5 / D83.6 — For each major game, review the design, data and implementation, then record internal, mobile and accessibility checks.
  - [ ] [L3822-3829](MASTER-BUILD-SPEC-2026-08.md#L3822-L3829) · August requirement — Check search visibility, analytics and performance before release. Monitor after release and record follow-up changes. Keep experimental status visible for unfinished work.
- [ ] [160 · Product priority matrix](MASTER-BUILD-SPEC-2026-08.md#L3833-L3879)
  - [ ] [L3835-3838](MASTER-BUILD-SPEC-2026-08.md#L3835-L3838) · August requirement — Track immediate correctness problems with data, profiles, accounts and leaderboards.
  - [ ] [L3839-3843](MASTER-BUILD-SPEC-2026-08.md#L3839-L3843) · X116.1 / X116.2 / X116.3 / X012.1 / X012.2 — Give immediate priority to ticker, footer duplication, reporting, global help and save integrity.
  - [ ] [L3844-3847](MASTER-BUILD-SPEC-2026-08.md#L3844-L3847) · August requirement — Treat broken standings, competitions, positions, team or league mappings and performance bottlenecks as immediate issues.
  - [ ] [L3849-3855](MASTER-BUILD-SPEC-2026-08.md#L3849-L3855) · X012.7 / X012.8 — Keep both soccer flagships, competitions, the match centre, a reusable manager engine and cloud saves in the first depth milestone.
  - [ ] [L3857-3863](MASTER-BUILD-SPEC-2026-08.md#L3857-L3863) · August requirement — Retain the next expansion stage for Conquest, a shared draft system, Sports Bingo, cards, arcade games and the WNBA.
  - [ ] [L3865-3870](MASTER-BUILD-SPEC-2026-08.md#L3865-L3870) · D82.1 / D80.5 / X091.1 — Retain friends, shared challenges, private rooms, leagues and tournaments in the social stage.
  - [ ] [L3872-3876](MASTER-BUILD-SPEC-2026-08.md#L3872-L3876) · August requirement — Keep tower defense, Sports Party, Sports Empire and futuristic worlds as experimental work.
- [ ] [161 · 90-day build target](MASTER-BUILD-SPEC-2026-08.md#L3880-L3906)
  - [ ] [L3882-3883](MASTER-BUILD-SPEC-2026-08.md#L3882-L3883) · August requirement — Retain a repository and data audit as the first two weeks of the original sequence.
  - [ ] [L3885-3892](MASTER-BUILD-SPEC-2026-08.md#L3885-L3892) · X116.1 / X116.3 — The second stage covers profile, leaderboard, ticker, footer, reporting and help fixes in weeks two to four.
  - [ ] [L3894-3898](MASTER-BUILD-SPEC-2026-08.md#L3894-L3898) · August requirement — Retain central data checks for weeks three to six and the Club Manager infrastructure review for weeks five to ten.
  - [ ] [L3900-3903](MASTER-BUILD-SPEC-2026-08.md#L3900-L3903) · X012.7 — Start cloud save, competition and match centre foundations in weeks seven to twelve. Limit simultaneous major games.
- [ ] [162 · 6-Month Target](MASTER-BUILD-SPEC-2026-08.md#L3907-L3920)
  - [ ] [L3909-3914](MASTER-BUILD-SPEC-2026-08.md#L3909-L3914) · August requirement — Keep the six-month targets for the soccer games, WNBA, Conquest and universal draft.
  - [ ] [L3915-3917](MASTER-BUILD-SPEC-2026-08.md#L3915-L3917) · D79.6 / D80.5 — Include shareable cards, achievements and social challenges in the same target.
- [ ] [163 · 12-Month Target](MASTER-BUILD-SPEC-2026-08.md#L3921-L3934)
  - [ ] [L3923-3928](MASTER-BUILD-SPEC-2026-08.md#L3923-L3928) · D82.1 — Retain the annual targets for a unified profile, deep careers, multiplayer leagues, an arcade system and Sports Empire.
  - [ ] [L3929-3931](MASTER-BUILD-SPEC-2026-08.md#L3929-L3931) · August requirement — Retain the tower defense prototype and large seasonal contests. Check player demand before investing in further native or PWA polish.
- [ ] [164 · Greatest Website Ever Quality Bar](MASTER-BUILD-SPEC-2026-08.md#L3935-L3955)
  - [ ] [L3937-3940](MASTER-BUILD-SPEC-2026-08.md#L3937-L3940) · August requirement — Require working outcomes beyond compilation, a page load and visible controls.
  - [ ] [L3942-3948](MASTER-BUILD-SPEC-2026-08.md#L3942-L3948) · August requirement — Check enjoyment, clarity, correctness, responsiveness, accessibility and speed with representative players and devices.
  - [ ] [L3949-3952](MASTER-BUILD-SPEC-2026-08.md#L3949-L3952) · August requirement — Require testing, measurement, integration with the platform and regression checks before completion.
- [ ] [165 · Definition of Done, Game](MASTER-BUILD-SPEC-2026-08.md#L3956-L3978)
  - [ ] [L3958-3963](MASTER-BUILD-SPEC-2026-08.md#L3958-L3963) · August requirement — Require a clear objective, accurate rules, reliable controls, validated data and deterministic scoring before closing any game.
  - [ ] [L3964-3966](MASTER-BUILD-SPEC-2026-08.md#L3964-L3966) · August requirement — Verify the stored result, profile update and leaderboard contribution together.
  - [ ] [L3967-3972](MASTER-BUILD-SPEC-2026-08.md#L3967-L3972) · X116.1 / X011.1 — Exercise the mobile and accessible flows, help, report, appropriate sharing, loading and error handling.
  - [ ] [L3973-3975](MASTER-BUILD-SPEC-2026-08.md#L3973-L3975) · August requirement — Require QA results and analytics evidence. Check search setup on indexable games.
- [ ] [166 · Definition of Done, Simulation](MASTER-BUILD-SPEC-2026-08.md#L3979-L3997)
  - [ ] [L3981-3986](MASTER-BUILD-SPEC-2026-08.md#L3981-L3986) · D84.6 / D43.1 — For simulations verify versioned saves, reload, season advancement, schedules and standings.
  - [ ] [L3987-3992](MASTER-BUILD-SPEC-2026-08.md#L3987-L3992) · D34.6 / D27.2 — Check contracts, transfers, injuries, factual news, impacts on board, fans and players and reconciled finances.
  - [ ] [L3993-3994](MASTER-BUILD-SPEC-2026-08.md#L3993-L3994) · X032.2 — Run the correct historical rules and reject impossible simulation states.
- [ ] [167 · Definition of Done, Interactive Game](MASTER-BUILD-SPEC-2026-08.md#L3998-L4017)
  - [ ] [L4000-4006](MASTER-BUILD-SPEC-2026-08.md#L4000-L4006) · X011.1 — Test keyboard, touch, mouse, character movement, collision and animation for interactive games.
  - [ ] [L4007-4011](MASTER-BUILD-SPEC-2026-08.md#L4007-L4011) · August requirement — Verify scoring, failure recovery, retry and difficulty. Measure frame rate and input latency.
  - [ ] [L4012-4014](MASTER-BUILD-SPEC-2026-08.md#L4012-L4014) · D83.2 / D83.3 — Test pause, reduced motion and optional sound with a working mute control.
- [ ] [168 · Regression Test List](MASTER-BUILD-SPEC-2026-08.md#L4018-L4038)
  - [ ] [L4020-4027](MASTER-BUILD-SPEC-2026-08.md#L4020-L4027) · D77.1 — Before major releases retest home, ticker, login, logout, profile, leaderboard and a daily game.
  - [ ] [L4028-4030](MASTER-BUILD-SPEC-2026-08.md#L4028-L4030) · August requirement — Include Club Manager, Soccer Career and a representative game from every engine in the release checks.
  - [ ] [L4031-4035](MASTER-BUILD-SPEC-2026-08.md#L4031-L4035) · D84.6 — Repeat mobile play, ad placement, footer, metadata, save and reload checks before release.
- [ ] [169 · Product Philosophy](MASTER-BUILD-SPEC-2026-08.md#L4039-L4058)
  - [ ] [L4041-4048](MASTER-BUILD-SPEC-2026-08.md#L4041-L4048) · August requirement — Check whether each sport combines fast, playful competition with detailed information, surprise and optional depth.
  - [ ] [L4050-4055](MASTER-BUILD-SPEC-2026-08.md#L4050-L4055) · August requirement — Check for excessive spreadsheets, gambling cues, shallow content, crowded directories and slow statistics.
- [ ] [170 · Competitor Inspiration Rule](MASTER-BUILD-SPEC-2026-08.md#L4059-L4081)
  - [ ] [L4061-4066](MASTER-BUILD-SPEC-2026-08.md#L4061-L4066) · August requirement — Preserve original reference list for management depth, franchise structure, careers, media, social features and live information.
  - [ ] [L4067-4071](MASTER-BUILD-SPEC-2026-08.md#L4067-L4071) · August requirement — Retain swipe input, quiz variety, daily social puzzles, easy browser controls and idle improvements as interaction references.
  - [ ] [L4073-4078](MASTER-BUILD-SPEC-2026-08.md#L4073-L4078) · August requirement — Review originality of code, art, interface, writing and mechanics.
- [ ] [171 · External-Fact Verification Rule](MASTER-BUILD-SPEC-2026-08.md#L4082-L4096)
  - [ ] [L4084-4087](MASTER-BUILD-SPEC-2026-08.md#L4084-L4087) · X004.6 / X113.7 — Verify rules, fixtures, membership, expansion, formats and player status against authoritative sources. Date and preserve each edition.
  - [ ] [L4089-4091](MASTER-BUILD-SPEC-2026-08.md#L4089-L4091) · X112.6 / X112.7 — Verify the source examples of a 36-team Champions League phase with eight opponents and four pots of nine against the former 32-team group format. Test by year.
  - [ ] [L4093](MASTER-BUILD-SPEC-2026-08.md#L4093) · X112.5 — Check the cited 2027 WNBA 50-game schedule against the official season before enabling the configuration.
- [ ] [172 · Google / Ads / Search Rule of Thumb](MASTER-BUILD-SPEC-2026-08.md#L4097-L4112)
  - [ ] [L4099-4103](MASTER-BUILD-SPEC-2026-08.md#L4099-L4103) · August requirement — Recheck current search spam and game advertisement guidance. Assess usefulness, accidental clicks and navigation safety.
  - [ ] [L4105-4109](MASTER-BUILD-SPEC-2026-08.md#L4105-L4109) · August requirement — Prohibit low-value bulk pages, ads beside repeated controls, misleading navigation and incentives that degrade play.
- [ ] [173 · The Meta-Game](MASTER-BUILD-SPEC-2026-08.md#L4113-L4138)
  - [ ] [L4115-4124](MASTER-BUILD-SPEC-2026-08.md#L4115-L4124) · D77.6 — Unify platform and sport IQ, XP, level and streak on the user profile.
  - [ ] [L4125-4135](MASTER-BUILD-SPEC-2026-08.md#L4125-L4135) · D79.2 / D79.6 — Connect achievements, trophies, rankings, careers, dynasties, territory, cards, friends and records to the same returning player.
- [ ] [174 · The Sports Life Loop](MASTER-BUILD-SPEC-2026-08.md#L4139-L4160)
  - [ ] [L4141-4148](MASTER-BUILD-SPEC-2026-08.md#L4141-L4148) · D80.5 — Test discovery through search or sharing, a quick game, scoring, profile, leaderboard and challenge.
  - [ ] [L4149-4157](MASTER-BUILD-SPEC-2026-08.md#L4149-L4157) · D01.1 / D75.6 — Follow deeper play through account setup, saving, achievements, return play, a long career, sharing and reinviting a friend.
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
  - [ ] [L4236-4240](MASTER-BUILD-SPEC-2026-08.md#L4236-L4240) · D01.1 / D82.1 — Validate the manager systems before reuse. Check shared stability for interactive games and identity and saves for multiplayer.
  - [ ] [L4242-4247](MASTER-BUILD-SPEC-2026-08.md#L4242-L4247) · August requirement — Keep decisions documented, maintainable, configurable and based on verified data. Derive settings safely when possible.
  - [ ] [L4249-4257](MASTER-BUILD-SPEC-2026-08.md#L4249-L4257) · August requirement — Require usable features, working actions and visible error handling. Review quality independently of code volume.
- [ ] [A · Owner's Priority Phrases Translated](MASTER-BUILD-SPEC-2026-08.md#L4261-L4294)
  - [ ] [L4263-4270](MASTER-BUILD-SPEC-2026-08.md#L4263-L4270) · D04.4 — Tie animation and control feedback to events, use original configurable management rules and prioritize reusable player value.
  - [ ] [L4272-4279](MASTER-BUILD-SPEC-2026-08.md#L4272-L4279) · August requirement — Audit valuable routes for discovery, rendering, canonical tags, sitemap, metadata and substance. Validate central data and every production action.
  - [ ] [L4281-4291](MASTER-BUILD-SPEC-2026-08.md#L4281-L4291) · August requirement — Automate verified puzzles, model realistic consequences, animate meaningful changes and use original interactions and layouts.
- [ ] [B · Master Checklist](MASTER-BUILD-SPEC-2026-08.md#L4295-L4421)
  - [ ] [L4297-4303](MASTER-BUILD-SPEC-2026-08.md#L4297-L4303) · X116.1 — Check the shared shell, single footer, help, reports, analytics and ad integration.
  - [ ] [L4304-4307](MASTER-BUILD-SPEC-2026-08.md#L4304-L4307) · D01.1 / D79.6 — Cover the same profile, saves, leaderboards and achievements across games.
  - [ ] [L4309-4318](MASTER-BUILD-SPEC-2026-08.md#L4309-L4318) · X004.6 / X113.3 / X113.7 — Check canonical players, clubs, leagues, seasons and competitions, validation, current and historical snapshots and provenance.
  - [ ] [L4320-4325](MASTER-BUILD-SPEC-2026-08.md#L4320-L4325) · D01.1 / D02.4 / D77.1 — Check home clarity, resume, today’s games, live ticker and favorite teams.
  - [ ] [L4326-4329](MASTER-BUILD-SPEC-2026-08.md#L4326-L4329) · D75.6 / X116.1 — Verify profile, sharing, help and report access.
  - [ ] [L4331-4338](MASTER-BUILD-SPEC-2026-08.md#L4331-L4338) · D27.1 / D28.5 / D34.6 — Review manager creation, staff, board, supporters, finance, transfers and contracts in Club Manager.
  - [ ] [L4339-4347](MASTER-BUILD-SPEC-2026-08.md#L4339-L4347) · X029.4 / D23.3 / D43.1 / D28.3 / D45.6 — Retain scouting, academy, tactics, matches, competition eras, facilities, manager XP and news in the manager checklist.
  - [ ] [L4349-4355](MASTER-BUILD-SPEC-2026-08.md#L4349-L4355) · D17.2 / D20.3 — Check academy entry, development, training drills, matches, contracts and moves in Soccer Career.
  - [ ] [L4356-4363](MASTER-BUILD-SPEC-2026-08.md#L4356-L4363) · D66.6 / D67.1 / D67.4 / D21.3 / D22.4 — Include life, fame, media, relationships, sponsors, injuries, international selection and legacy in the career checklist.
  - [ ] [L4365-4374](MASTER-BUILD-SPEC-2026-08.md#L4365-L4374) · August requirement — Track NBA, NFL, MLB, NHL, WNBA, college football and basketball, soccer and future sports separately.
  - [ ] [L4376-4385](MASTER-BUILD-SPEC-2026-08.md#L4376-L4385) · D76.1 / D73.3 / X091.1 — Preserve engines for territory, drafts, cards, bingo, interactive arcade, Sports Party, Sports Empire, tower defense and multiplayer.
  - [ ] [L4387-4395](MASTER-BUILD-SPEC-2026-08.md#L4387-L4395) · X115.1 / X115.5 / X116.2 — Check moderation, filtered names, reporting, privacy, ad safety, rights and fictional sponsors. Exclude real-money betting.
  - [ ] [L4397-4405](MASTER-BUILD-SPEC-2026-08.md#L4397-L4405) · August requirement — Check sitemap, canonical URLs, metadata, internal links, indexing directives, page quality and render speed. Reject redundant bulk content.
  - [ ] [L4407-4413](MASTER-BUILD-SPEC-2026-08.md#L4407-L4413) · D83.3 / D83.4 — Include unit, integration, full journey, visual, mobile and accessibility coverage.
  - [ ] [L4414-4418](MASTER-BUILD-SPEC-2026-08.md#L4414-L4418) · X117.1 — Verify source data, migration, leaderboards, ticker and ads.
- [ ] [C · Sources / Current-Fact References](MASTER-BUILD-SPEC-2026-08.md#L4422-L4451)
  - [ ] [L4424-4430](MASTER-BUILD-SPEC-2026-08.md#L4424-L4430) · August requirement — Keep the Club Manager and What’s New source links for comparison with published behavior.
  - [ ] [L4432-4439](MASTER-BUILD-SPEC-2026-08.md#L4432-L4439) · X112.5 / X112.7 — Preserve both UEFA format references and the WNBA schedule reference. Recheck each edition before use.
  - [ ] [L4441-4448](MASTER-BUILD-SPEC-2026-08.md#L4441-L4448) · August requirement — Keep the Google search spam, game-page ads and placement policy references with the release checks.
- [ ] [END · End of Master Specification (changelog, status)](MASTER-BUILD-SPEC-2026-08.md#L4452-L4462)
  - [ ] [L4454](MASTER-BUILD-SPEC-2026-08.md#L4454) · August requirement — Keep a changelog, versioned schema and current implementation record.
  - [ ] [L4459-4461](MASTER-BUILD-SPEC-2026-08.md#L4459-L4461) · August requirement — Retain Appendix D as the source of reusable engineering requirements.
- [ ] [D1 · Domain Model Overview](MASTER-BUILD-SPEC-2026-08.md#L4463-L4566)
  - [ ] [L4465-4476](MASTER-BUILD-SPEC-2026-08.md#L4465-L4476) · X001.4 / X115.1 — Model users, usernames, avatars, preferences, favorite sports and teams, safety flags and roles as identity data.
  - [ ] [L4478-4488](MASTER-BUILD-SPEC-2026-08.md#L4478-L4488) · August requirement — Represent sport, country, region, player, team, league, competition, season and venue in the sports data model.
  - [ ] [L4489-4493](MASTER-BUILD-SPEC-2026-08.md#L4489-L4493) · D03.1 / X113.7 — Connect statistical records with roster snapshots, transfers, contracts and historical snapshots.
  - [ ] [L4495-4506](MASTER-BUILD-SPEC-2026-08.md#L4495-L4506) · D77.1 — Keep definitions, modes, puzzles, answers, sessions, attempts, scores, results, daily instances and game versions distinct.
  - [ ] [L4508-4517](MASTER-BUILD-SPEC-2026-08.md#L4508-L4517) · D84.6 — Represent the save, world, club, manager, staff, squad, finances and facilities together.
  - [ ] [L4518-4522](MASTER-BUILD-SPEC-2026-08.md#L4518-L4522) · D27.1 — Persist relationships, objectives, events, competition and match state with the simulation.
  - [ ] [L4524-4533](MASTER-BUILD-SPEC-2026-08.md#L4524-L4533) · D82.1 — Account for friends, follows, challenges, rooms, private leagues, tournaments, notifications and shared results.
  - [ ] [L4535-4544](MASTER-BUILD-SPEC-2026-08.md#L4535-L4544) · X082.2 / X082.7 / X083.8 — Keep currency, wallet and transaction records alongside rewards, cards, packs, collections and upgrades.
  - [ ] [L4546-4554](MASTER-BUILD-SPEC-2026-08.md#L4546-L4554) · August requirement — Model news, headlines, polls, records, guides, frequently asked questions and release notes.
  - [ ] [L4556-4563](MASTER-BUILD-SPEC-2026-08.md#L4556-L4563) · X116.7 / X115.8 — Keep reports, moderation actions, data conflicts, import jobs, deployments and feature flags traceable.
- [ ] [D2 · Database Design Principles](MASTER-BUILD-SPEC-2026-08.md#L4567-L4590)
  - [ ] [L4569-4572](MASTER-BUILD-SPEC-2026-08.md#L4569-L4572) · X113.4 / X113.7 — Key entities by stable IDs. Use season IDs for historical states, snapshot or version IDs for changes and foreign keys where supported.
  - [ ] [L4573-4579](MASTER-BUILD-SPEC-2026-08.md#L4573-L4579) · August requirement — Index player lookups by sport and current or historical team. Cover team lookups by league or season and competitions by season.
  - [ ] [L4580-4582](MASTER-BUILD-SPEC-2026-08.md#L4580-L4582) · X116.5 — Index results by user, rankings by score and date and reports by status and priority.
  - [ ] [L4583-4585](MASTER-BUILD-SPEC-2026-08.md#L4583-L4585) · August requirement — Preserve immutable history, store UTC timestamps with local display and use integer or decimal amounts for exact accounting.
  - [ ] [L4586-4587](MASTER-BUILD-SPEC-2026-08.md#L4586-L4587) · August requirement — Use transactions for ranking, currency and save changes. Validate score, level, currency and achievements on the server.
- [ ] [D3 · Example User Table](MASTER-BUILD-SPEC-2026-08.md#L4591-L4616)
  - [ ] [L4593-4601](MASTER-BUILD-SPEC-2026-08.md#L4593-L4601) · August requirement — Check user ID, creation and update times, username reference, email provider, last login, account status and moderation status.
  - [ ] [L4602-4611](MASTER-BUILD-SPEC-2026-08.md#L4602-L4611) · X001.4 / D77.6 — Cover time zone, locale, favorite sport, avatar, level, XP, Ball IQ, current and longest streak and last daily activity.
  - [ ] [L4613](MASTER-BUILD-SPEC-2026-08.md#L4613) · August requirement — Give derived metrics one documented authority. Require a specific caching reason for additional stored copies.
- [ ] [D4 · Example Game Result Table](MASTER-BUILD-SPEC-2026-08.md#L4617-L4640)
  - [ ] [L4619-4627](MASTER-BUILD-SPEC-2026-08.md#L4619-L4627) · D77.1 — Tie result ID to user, game, mode, puzzle, session and start and completion times.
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
  - [ ] [L4707-4715](MASTER-BUILD-SPEC-2026-08.md#L4707-L4715) · D84.6 / D79.6 — Map account, profile, statistics, achievements and saves reads to the proposed domain API.
  - [ ] [L4716-4720](MASTER-BUILD-SPEC-2026-08.md#L4716-L4720) · D77.1 / X116.1 — Map session and result submission, game definition, daily instance and game-specific report operations.
  - [ ] [L4721-4725](MASTER-BUILD-SPEC-2026-08.md#L4721-L4725) · August requirement — Cover leaderboard, ticker, competition, team and player reads against the suggested endpoints.
  - [ ] [L4727-4731](MASTER-BUILD-SPEC-2026-08.md#L4727-L4731) · D84.6 — Verify simulation save creation, retrieval, advancement and actions against the original route examples.
  - [ ] [L4732-4737](MASTER-BUILD-SPEC-2026-08.md#L4732-L4737) · D34.6 — Cover transfer and contract offers, tactics and substitutions. Verify authorization on every write.
- [ ] [D9 · Server Authoritative Game Flow](MASTER-BUILD-SPEC-2026-08.md#L4741-L4762)
  - [ ] [L4743-4746](MASTER-BUILD-SPEC-2026-08.md#L4743-L4746) · August requirement — Have the server issue a session ID and puzzle or state seed before play. Collect the final actions or result against that session.
  - [ ] [L4747-4752](MASTER-BUILD-SPEC-2026-08.md#L4747-L4752) · August requirement — Verify the puzzle, rules, time, answer and score on the server.
  - [ ] [L4753-4759](MASTER-BUILD-SPEC-2026-08.md#L4753-L4759) · August requirement — Record the result, award XP and leaderboard points, update profile aggregates and return the canonical result for display. Reject client-selected ranking scores.
- [ ] [D10 · Feature Flags](MASTER-BUILD-SPEC-2026-08.md#L4763-L4783)
  - [ ] [L4765-4772](MASTER-BUILD-SPEC-2026-08.md#L4765-L4772) · August requirement — Gate game versions, beta features, experimental matchmaking, scoring changes, redesigns, migrations and new ad placements with feature flags.
  - [ ] [L4774-4778](MASTER-BUILD-SPEC-2026-08.md#L4774-L4778) · August requirement — Test individual user, percentage, administrator and environment rollout scopes.
  - [ ] [L4780](MASTER-BUILD-SPEC-2026-08.md#L4780) · X117.7 — Retain features that existing saves or links still reference.
- [ ] [D11 · Game Registry](MASTER-BUILD-SPEC-2026-08.md#L4784-L4814)
  - [ ] [L4786-4794](MASTER-BUILD-SPEC-2026-08.md#L4786-L4794) · August requirement — Check every game registry entry for a stable ID, slug, title, sport, category, status and engine.
  - [ ] [L4795-4802](MASTER-BUILD-SPEC-2026-08.md#L4795-L4802) · X002.4 — Verify daily, indexing, multiplayer and premium settings, leaderboard weight, current version and release and update dates.
  - [ ] [L4804-4811](MASTER-BUILD-SPEC-2026-08.md#L4804-L4811) · X002.2 — Use one registry for navigation and discovery. Distinguish active, beta, experimental, deprecated and archived entries.
- [ ] [D12 · Game Versioning](MASTER-BUILD-SPEC-2026-08.md#L4815-L4829)
  - [ ] [L4817-4822](MASTER-BUILD-SPEC-2026-08.md#L4817-L4822) · X112.8 — Record the game, rules and data versions with each result.
  - [ ] [L4824-4826](MASTER-BUILD-SPEC-2026-08.md#L4824-L4826) · X112.3 — Retain prior scoring editions for existing results. Apply the new edition to new results.
- [ ] [D13 · Daily Puzzle Generation](MASTER-BUILD-SPEC-2026-08.md#L4830-L4844)
  - [ ] [L4832-4836](MASTER-BUILD-SPEC-2026-08.md#L4832-L4836) · D77.1 — Build the daily candidate pool, validate entries, estimate difficulty and remove duplicates.
  - [ ] [L4837-4839](MASTER-BUILD-SPEC-2026-08.md#L4837-L4839) · D77.1 — Publish and freeze the daily instance, then monitor reports against it.
  - [ ] [L4840-4841](MASTER-BUILD-SPEC-2026-08.md#L4840-L4841) · D77.2 — Give a critical emergency replacement a new version. Preserve the original completed results.
- [ ] [D14 · Puzzle Generation Tests](MASTER-BUILD-SPEC-2026-08.md#L4845-L4861)
  - [ ] [L4847-4851](MASTER-BUILD-SPEC-2026-08.md#L4847-L4851) · D73.3 — Require one intended answer unless the game allows several. Resolve every clue against a real entity with matching dates.
  - [ ] [L4852-4854](MASTER-BUILD-SPEC-2026-08.md#L4852-L4854) · D73.3 — Validate positions, sport, team and league for each generated puzzle.
  - [ ] [L4855-4858](MASTER-BUILD-SPEC-2026-08.md#L4855-L4858) · August requirement — Check difficulty bounds, prohibited data, repeat cooldown and scoring metadata before release.
- [ ] [D15 · Game UI State Machine](MASTER-BUILD-SPEC-2026-08.md#L4862-L4878)
  - [ ] [L4864-4869](MASTER-BUILD-SPEC-2026-08.md#L4864-L4869) · D77.5 — Define the idle, loading, ready, playing and paused states for each game.
  - [ ] [L4870-4875](MASTER-BUILD-SPEC-2026-08.md#L4870-L4875) · August requirement — Model success, failure, results and errors explicitly. Verify that incompatible states cannot appear together.
- [ ] [D16 · Global Loading Experience](MASTER-BUILD-SPEC-2026-08.md#L4879-L4897)
  - [ ] [L4881-4887](MASTER-BUILD-SPEC-2026-08.md#L4881-L4887) · August requirement — Show a loading skeleton or cached content with progress and a retry route. Keep the page visible.
  - [ ] [L4889-4894](MASTER-BUILD-SPEC-2026-08.md#L4889-L4894) · August requirement — Identify the actual task while loading the match engine or player data and preparing saves. Reject randomly advancing progress indicators.
- [ ] [D17 · Global Error Experience](MASTER-BUILD-SPEC-2026-08.md#L4898-L4910)
  - [ ] [L4900-4904](MASTER-BUILD-SPEC-2026-08.md#L4900-L4904) · X012.1 / X012.2 / X116.1 — Explain a failure, state whether progress is safe and offer retry and reporting from that screen.
  - [ ] [L4906-4907](MASTER-BUILD-SPEC-2026-08.md#L4906-L4907) · X012.2 / X012.8 — Test a failed result submission, keeping the local session and preventing a double award on retry.
- [ ] [D18 · Sports Data Import Pipeline](MASTER-BUILD-SPEC-2026-08.md#L4911-L4933)
  - [ ] [L4913-4917](MASTER-BUILD-SPEC-2026-08.md#L4913-L4917) · X113.3 / X113.4 — Fetch, parse and normalize each sports feed. Validate the rows and resolve identity conflicts before accepting changes.
  - [ ] [L4918-4923](MASTER-BUILD-SPEC-2026-08.md#L4918-L4923) · X113.7 — Compare against the previous snapshot, review material changes, version and publish, invalidate affected caches and rerun regressions.
  - [ ] [L4925-4930](MASTER-BUILD-SPEC-2026-08.md#L4925-L4930) · August requirement — Require review when a player moves, a competition changes format, league membership changes or a player changes position or retirement status.
- [ ] [D19 · Data Diff View](MASTER-BUILD-SPEC-2026-08.md#L4934-L4944)
  - [ ] [L4936-4939](MASTER-BUILD-SPEC-2026-08.md#L4936-L4939) · August requirement — Show administrators the previous and new value for age, club and league. Retain all three source examples.
  - [ ] [L4941](MASTER-BUILD-SPEC-2026-08.md#L4941) · August requirement — Support explicit acceptance or rejection of changes on manually reviewed imports.
- [ ] [D20 · Historical Snapshot Rule](MASTER-BUILD-SPEC-2026-08.md#L4945-L4958)
  - [ ] [L4947-4950](MASTER-BUILD-SPEC-2026-08.md#L4947-L4950) · D03.1 — After a live player edit, compare the saved 2005–06 Barcelona squad to its original record.
  - [ ] [L4952-4955](MASTER-BUILD-SPEC-2026-08.md#L4952-L4955) · D03.1 / X113.7 — Resolve season, roster and rules versions from a historical save.
- [ ] [D21 · World Simulation](MASTER-BUILD-SPEC-2026-08.md#L4959-L4979)
  - [ ] [L4961-4965](MASTER-BUILD-SPEC-2026-08.md#L4961-L4965) · D08.5 / D14.4 — Check every fixture, transfer, injury and development change when advancing the management world to another event.
  - [ ] [L4966-4967](MASTER-BUILD-SPEC-2026-08.md#L4966-L4967) · D46.3 / D47.1 — Review retirements and new players after a rollover. Check for duplicate identities, return from a loan and any agreed postponement.
  - [ ] [L4968-4971](MASTER-BUILD-SPEC-2026-08.md#L4968-L4971) · August requirement — Carry staff, finances, board decisions and media stories into the new world state.
  - [ ] [L4973-4976](MASTER-BUILD-SPEC-2026-08.md#L4973-L4976) · D03.4 — Test a detailed user club, intermediate rivals and simplified remote leagues across promotions, job moves and transfers.
- [ ] [D22 · Simulation Determinism](MASTER-BUILD-SPEC-2026-08.md#L4980-L4996)
  - [ ] [L4982-4988](MASTER-BUILD-SPEC-2026-08.md#L4982-L4988) · D03.6 / D42.1 — Use seeded decisions to reproduce reports, season playback, checks and failures in the same world.
  - [ ] [L4990-4993](MASTER-BUILD-SPEC-2026-08.md#L4990-L4993) · August requirement — Keep world, match and event seeds. Verify that inspecting one decision never advances a separate random stream.
- [ ] [D23 · Match Simulation Model](MASTER-BUILD-SPEC-2026-08.md#L4997-L5026)
  - [ ] [L4999-5001](MASTER-BUILD-SPEC-2026-08.md#L4999-L5001) · D12.2 / D12.4 / D23.3 — Compare the raw XI and match strength with a form change. Track the position cost separately.
  - [ ] [L5002-5005](MASTER-BUILD-SPEC-2026-08.md#L5002-L5005) · D40.3 / D40.4 — Check how tactics, fatigue, injuries and morale affect the same matchup.
  - [ ] [L5006](MASTER-BUILD-SPEC-2026-08.md#L5006) · X006.4 / D12.4 — Use the same form adjustment in the lineup and simulation. Only rated appearances move the window.
  - [ ] [L5007-5009](MASTER-BUILD-SPEC-2026-08.md#L5007-L5009) · D39.2 — Model home advantage, weather where relevant and sourced, and competition context.
  - [ ] [L5011-5016](MASTER-BUILD-SPEC-2026-08.md#L5011-L5016) · D40.5 / D42.3 — Reconcile score, shots, shots on target, possession and corners with the match.
  - [ ] [L5017-5021](MASTER-BUILD-SPEC-2026-08.md#L5017-L5021) · D40.5 / D42.1 / D42.4 — Keep cards, fouls, substitutions and player ratings consistent with the event timeline.
  - [ ] [L5023](MASTER-BUILD-SPEC-2026-08.md#L5023) · D42.2 — Across repeated matches require measurable differences from team strength and preparation while still allowing upsets.
- [ ] [D24 · Event Probability Model](MASTER-BUILD-SPEC-2026-08.md#L5027-L5042)
  - [ ] [L5029-5036](MASTER-BUILD-SPEC-2026-08.md#L5029-L5036) · D40.3 — Include time, score, team strength, tactics, fatigue, role and recent events when calculating the chance of each event.
  - [ ] [L5038-5039](MASTER-BUILD-SPEC-2026-08.md#L5038-L5039) · August requirement — Confirm a trailing side usually takes more attacking risks in the final ten minutes when its tactics allow that response.
- [ ] [D25 · Match Presentation Engine](MASTER-BUILD-SPEC-2026-08.md#L5043-L5059)
  - [ ] [L5045-5056](MASTER-BUILD-SPEC-2026-08.md#L5045-L5056) · D40.5 / D42.1 — Drive commentary, animation, statistics, score, timeline and crowd reaction from the same match event. Presentation changes must leave the simulation intact.
- [ ] [D26 · Match Event Types](MASTER-BUILD-SPEC-2026-08.md#L5060-L5143)
  - [ ] [L5062-5082](MASTER-BUILD-SPEC-2026-08.md#L5062-L5082) · D40.1 / D42.1 — Exercise the full football feed including deflections, throw-ins, offside, three penalty outcomes, VAR, substitutions, injury and phase boundaries.
  - [ ] [L5084-5096](MASTER-BUILD-SPEC-2026-08.md#L5084-L5096) · D40.1 / D42.1 — Replay basketball possessions, shots of each value, free throws, rebounds, assists, steals, blocks, fouls, timeouts, substitutions and quarter endings.
  - [ ] [L5098-5113](MASTER-BUILD-SPEC-2026-08.md#L5098-L5113) · D40.1 / D42.1 — Check each gridiron event from snap to full time. Include complete and incomplete passes, runs, turnovers, sacks, fumbles, punts, scores, penalties and timeouts.
  - [ ] [L5115-5126](MASTER-BUILD-SPEC-2026-08.md#L5115-L5126) · D40.1 / D42.1 — Reconcile pitches, balls, strikes, fouls, walks, hits, home runs, stolen bases, errors, outs and innings with the baseball line score.
  - [ ] [L5128-5138](MASTER-BUILD-SPEC-2026-08.md#L5128-L5138) · D40.1 / D42.1 — Verify hockey shots, goals, saves, rebounds, hits, penalties, power plays, faceoffs, periods and overtime.
  - [ ] [L5140](MASTER-BUILD-SPEC-2026-08.md#L5140) · August requirement — Reuse the basketball event model for WNBA and enforce its separate roster and schedule rules.
- [ ] [D27 · Soccer Match Animation V1](MASTER-BUILD-SPEC-2026-08.md#L5144-L5164)
  - [ ] [L5146-5158](MASTER-BUILD-SPEC-2026-08.md#L5146-L5158) · August requirement — Start with a 2D pitch and 22 players. Test positional anchors, movement, possession, passes, shot paths, keeper responses and distinct animations.
  - [ ] [L5160-5161](MASTER-BUILD-SPEC-2026-08.md#L5160-L5161) · August requirement — Avoid persistent label overlap and allow tapping or clicking a player for details.
- [ ] [D28 · Soccer Match Animation V2](MASTER-BUILD-SPEC-2026-08.md#L5165-L5178)
  - [ ] [L5167-5175](MASTER-BUILD-SPEC-2026-08.md#L5167-L5175) · August requirement — Add contextual movement and spacing, defensive lines, attacking runs, pressing, counterattacks, set pieces and corner routines.
- [ ] [D29 · Soccer Match Animation V3](MASTER-BUILD-SPEC-2026-08.md#L5179-L5192)
  - [ ] [L5181-5189](MASTER-BUILD-SPEC-2026-08.md#L5181-L5189) · August requirement — Consider higher fidelity sprites, skeletal animation, camera work, crowd, stadium effects and audio commentary once the underlying simulation is reliable.
- [ ] [D30 · Club Manager Home Screen](MASTER-BUILD-SPEC-2026-08.md#L5193-L5220)
  - [ ] [L5195-5200](MASTER-BUILD-SPEC-2026-08.md#L5195-L5200) · D05.1 / D43.1 / D27.4 — The Club Manager home screen shows the next fixture and league position alongside board confidence, fan confidence and player morale.
  - [ ] [L5201-5206](MASTER-BUILD-SPEC-2026-08.md#L5201-L5206) · D28.5 / D27.1 — At a glance, check window status, injuries, finances, inbox, active objective and manager XP after each advance.
  - [ ] [L5208-5213](MASTER-BUILD-SPEC-2026-08.md#L5208-L5213) · August requirement — Open squad, tactics, transfers, staff and academy directly from the manager home screen and return to the same career.
  - [ ] [L5214-5217](MASTER-BUILD-SPEC-2026-08.md#L5214-L5217) · August requirement — Offer direct access to finances, competitions, news and facilities from the same screen.
- [ ] [D31 · Club Manager inbox](MASTER-BUILD-SPEC-2026-08.md#L5221-L5240)
  - [ ] [L5223-5229](MASTER-BUILD-SPEC-2026-08.md#L5223-L5229) · D06.1 / D29.6 / D37.6 / D26.1 — Generate actionable inbox messages for player requests, contract requests, scouting results and staff offers from actual events.
  - [ ] [L5230-5233](MASTER-BUILD-SPEC-2026-08.md#L5230-L5233) · D06.2 / D28.4 / D38.5 / D33.5 — Surface board requests, sponsorship opportunities, injury updates and transfer bids while action is still possible.
  - [ ] [L5234-5237](MASTER-BUILD-SPEC-2026-08.md#L5234-L5237) · D06.4 / D45.3 — A media request or federation notice links to its event. Present responses and their costs where a decision is required.
- [ ] [D32 · Club Manager message consequences](MASTER-BUILD-SPEC-2026-08.md#L5241-L5256)
  - [ ] [L5243-5248](MASTER-BUILD-SPEC-2026-08.md#L5243-L5248) · D67.6 / D27.4 — Measure trust changes for players, staff, board, fans and media separately after a reply.
  - [ ] [L5249-5253](MASTER-BUILD-SPEC-2026-08.md#L5249-L5253) · D06.6 / D28.5 — Record the choice, finances and morale, then check that the decision can affect the likelihood of later events.
- [ ] [D33 · Club Manager negotiation timer](MASTER-BUILD-SPEC-2026-08.md#L5257-L5269)
  - [ ] [L5259-5264](MASTER-BUILD-SPEC-2026-08.md#L5259-L5264) · D33.5 / D36.5 / X023.7 — Track negotiating patience, relationship, deadline, counters and the walk-away threshold per negotiation.
  - [ ] [L5266](MASTER-BUILD-SPEC-2026-08.md#L5266) · August requirement — Compare talks with different leverage and patience. Allow talks to break down at different points.
- [ ] [D34 · Club Manager transfer AI](MASTER-BUILD-SPEC-2026-08.md#L5270-L5285)
  - [ ] [L5272-5277](MASTER-BUILD-SPEC-2026-08.md#L5272-L5277) · D32.1 / D34.1 — When another club bids, compare its available budget, squad need, age profile, valuation and tactical fit.
  - [ ] [L5278-5282](MASTER-BUILD-SPEC-2026-08.md#L5278-L5282) · August requirement — Separate reputation, manager preference, rivalry, prior relationship and financial pressure in the club’s transfer decisions.
- [ ] [D35 · Club Manager player value model](MASTER-BUILD-SPEC-2026-08.md#L5286-L5304)
  - [ ] [L5288-5293](MASTER-BUILD-SPEC-2026-08.md#L5288-L5293) · D34.1 / D12.1 / D46.5 — Check that ability, potential, age, contract term and positional scarcity each affect the simulated asking price.
  - [ ] [L5294](MASTER-BUILD-SPEC-2026-08.md#L5294) · D12.4 — Check changes to performance and price after the third appearance and once older performances leave the window.
  - [ ] [L5295-5299](MASTER-BUILD-SPEC-2026-08.md#L5295-L5299) · D34.1 / D29.5 — Review reputation, league level, market trend, demand and injuries independently of recent form.
  - [ ] [L5301](MASTER-BUILD-SPEC-2026-08.md#L5301) · D34.1 / D12.4 — Label market value as an estimate in the simulation and distinguish it from the negotiated fee.
- [ ] [D36 · Player contract system](MASTER-BUILD-SPEC-2026-08.md#L5305-L5326)
  - [ ] [L5307-5309](MASTER-BUILD-SPEC-2026-08.md#L5307-L5309) · D37.6 — Check length, wages and seasonal costs, including the youth limit. Keep bonus and clause requirements separate.
  - [ ] [L5310-5314](MASTER-BUILD-SPEC-2026-08.md#L5310-L5314) · D34.5 / X023.5 — Separate signing, appearance, goal, assist, clean sheet and trophy bonuses. Show the cost when each is earned.
  - [ ] [L5315](MASTER-BUILD-SPEC-2026-08.md#L5315) · D34.6 / X023.1 — Keep the negotiated role on the agreement and compare it with actual minutes.
  - [ ] [L5316-5317](MASTER-BUILD-SPEC-2026-08.md#L5316-L5317) · D37.3 / X023.3 — Retain buyout terms separately from release clauses. Test triggers from the club and player sides.
  - [ ] [L5318](MASTER-BUILD-SPEC-2026-08.md#L5318) · D20.6 / D34.6 — Disclose the representative’s fee, who pays it and when it is deducted.
  - [ ] [L5320-5323](MASTER-BUILD-SPEC-2026-08.md#L5320-L5323) · D34.6 / D37.6 — Retain all three satisfaction states and explain how the terms affect the response.
- [ ] [D37 · Player morale system](MASTER-BUILD-SPEC-2026-08.md#L5327-L5349)
  - [ ] [L5329-5336](MASTER-BUILD-SPEC-2026-08.md#L5329-L5336) · D19.1 / D19.3 / D19.6 / D20.3 — Distinguish starts from minutes. Consider wages, form, coach relationship, role and team success in feedback.
  - [ ] [L5337-5338](MASTER-BUILD-SPEC-2026-08.md#L5337-L5338) · D06.6 / D35.2 / D66.1 — Preserve playing-time promises and account for injuries before judging whether the manager kept them.
  - [ ] [L5340-5346](MASTER-BUILD-SPEC-2026-08.md#L5340-L5346) · D19.1 / D19.4 / D19.5 — Make morale effects on performance, transfer interest and conversations understandable and bounded.
- [ ] [D38 · Fan model](MASTER-BUILD-SPEC-2026-08.md#L5350-L5370)
  - [ ] [L5352-5357](MASTER-BUILD-SPEC-2026-08.md#L5352-L5357) · D28.1 — Model fan reaction to results, rivalries, ticket prices, transfer policy and use of young players.
  - [ ] [L5358-5361](MASTER-BUILD-SPEC-2026-08.md#L5358-L5361) · August requirement — Include attacking style, trophies, controversial decisions and stadium investment in fan sentiment.
  - [ ] [L5363-5367](MASTER-BUILD-SPEC-2026-08.md#L5363-L5367) · August requirement — Follow the effect on attendance, mood, social reaction and pressure on the club.
- [ ] [D39 · Board model](MASTER-BUILD-SPEC-2026-08.md#L5371-L5390)
  - [ ] [L5373-5375](MASTER-BUILD-SPEC-2026-08.md#L5373-L5375) · D27.3 — Keep results and available funds in the board decision. Avoid judging an alphabetical opening table.
  - [ ] [L5376-5380](MASTER-BUILD-SPEC-2026-08.md#L5376-L5380) · D27.1 / D27.2 — Include brand, objectives, facilities, transfer business and the long-term plan in the board review.
  - [ ] [L5382-5383](MASTER-BUILD-SPEC-2026-08.md#L5382-L5383) · D27.3 — Explain and debit confidence on a refusal as well as on an approval.
  - [ ] [L5384-5387](MASTER-BUILD-SPEC-2026-08.md#L5384-L5387) · D27.4 / D27.6 — Keep patience, bonuses, warnings and dismissal risk distinct from the confidence score.
- [ ] [D40 · Sacking system](MASTER-BUILD-SPEC-2026-08.md#L5391-L5408)
  - [ ] [L5393-5399](MASTER-BUILD-SPEC-2026-08.md#L5393-L5399) · D27.2 / D27.4 — Before dismissal, surface the cause, confidence, target, projected risk and trend.
  - [ ] [L5401-5405](MASTER-BUILD-SPEC-2026-08.md#L5401-L5405) · D27.4 — Review visible states from secure through review, risk and final warning.
- [ ] [D41 · Media system](MASTER-BUILD-SPEC-2026-08.md#L5409-L5429)
  - [ ] [L5411-5416](MASTER-BUILD-SPEC-2026-08.md#L5411-L5416) · D45.3 / D42.1 — Derive breaking news, match previews and match reports from events in the saved world.
  - [ ] [L5417-5421](MASTER-BUILD-SPEC-2026-08.md#L5417-L5421) · D45.2 / D45.4 / D27.4 — Distinguish rumors, completed transfers, injury reports, controversies and board pressure. Preserve later corrections.
  - [ ] [L5422-5424](MASTER-BUILD-SPEC-2026-08.md#L5422-L5424) · D22.1 / D42.5 / D45.6 — Check award coverage, tactical analysis and fan reactions against the actual season and matches.
  - [ ] [L5426](MASTER-BUILD-SPEC-2026-08.md#L5426) · D45.3 — Give every generated article a durable reference to its originating event.
- [ ] [D42 · Poll system](MASTER-BUILD-SPEC-2026-08.md#L5430-L5448)
  - [ ] [L5432-5437](MASTER-BUILD-SPEC-2026-08.md#L5432-L5437) · August requirement — Run interactive polls on potential sales, award winners and who should start. Keep players and lineups consistent with the current world.
  - [ ] [L5439-5445](MASTER-BUILD-SPEC-2026-08.md#L5439-L5445) · August requirement — Show vote counts, percentages and the result. If predictions are offered, check accuracy after the outcome. Keep questions neutral.
- [ ] [D43 · Ticker source of truth](MASTER-BUILD-SPEC-2026-08.md#L5449-L5458)
  - [ ] [L5451-5455](MASTER-BUILD-SPEC-2026-08.md#L5451-L5455) · August requirement — Filter one shared live-event feed for each page. Verify that the same event cannot show conflicting hardcoded results.
- [ ] [D44 · Live ticker failure modes](MASTER-BUILD-SPEC-2026-08.md#L5459-L5472)
  - [ ] [L5461-5464](MASTER-BUILD-SPEC-2026-08.md#L5461-L5464) · August requirement — Show the timestamp of the last update when live data is late and label scores as delayed where appropriate.
  - [ ] [L5466-5469](MASTER-BUILD-SPEC-2026-08.md#L5466-L5469) · August requirement — With no data show “Live scores temporarily unavailable.” Leave the score unknown.
- [ ] [D45 · Sports hubs](MASTER-BUILD-SPEC-2026-08.md#L5473-L5488)
  - [ ] [L5475-5480](MASTER-BUILD-SPEC-2026-08.md#L5475-L5480) · D04.1 / D77.1 — Each sport hub needs a hero, Play Today, live coverage, flagship links and links to the playing and management careers.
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
  - [ ] [L5576-5580](MASTER-BUILD-SPEC-2026-08.md#L5576-L5580) · D83.3 / X011.8 — Apply keyboard, accessible name, focus and motion checks in each game.
  - [ ] [L5581-5583](MASTER-BUILD-SPEC-2026-08.md#L5581-L5583) · D83.5 / X012.2 / X012.5 — Read errors at increased text size, announce the affected action and keep touch recovery controls reachable.
  - [ ] [L5585](MASTER-BUILD-SPEC-2026-08.md#L5585) · X011.4 — For reflex games, review a non-reflex option where feasible and document which decisions can be preserved.
- [ ] [D52 · Moderation system](MASTER-BUILD-SPEC-2026-08.md#L5589-L5609)
  - [ ] [L5591-5598](MASTER-BUILD-SPEC-2026-08.md#L5591-L5598) · X115.5 — Include usernames, biographies, team and club names, messages, public league names and shared text in moderation.
  - [ ] [L5600-5606](MASTER-BUILD-SPEC-2026-08.md#L5600-L5606) · X115.7 / X115.8 — Check local screening, backend validation, reporting and administrative overrides. Test ordinary sports terms containing a flagged substring.
- [ ] [D53 · Reserved names](MASTER-BUILD-SPEC-2026-08.md#L5610-L5624)
  - [ ] [L5612-5621](MASTER-BUILD-SPEC-2026-08.md#L5612-L5621) · August requirement — Reserve admin, moderator, support, DoUKnowBall, system, official and verified names. Include recognizable impersonation variants.
- [ ] [D54 · Friend system](MASTER-BUILD-SPEC-2026-08.md#L5625-L5642)
  - [ ] [L5627-5632](MASTER-BUILD-SPEC-2026-08.md#L5627-L5632) · X115.4 — Support sending, accepting and declining friend requests. Distinguish removing a friend from blocking them.
  - [ ] [L5634-5639](MASTER-BUILD-SPEC-2026-08.md#L5634-L5639) · X115.1 / X115.3 — Keep follow, mute and direct challenges as separate actions. Keep private account details out of every friend view.
- [ ] [D55 · Blocking](MASTER-BUILD-SPEC-2026-08.md#L5643-L5652)
  - [ ] [L5645-5649](MASTER-BUILD-SPEC-2026-08.md#L5645-L5649) · X115.4 — Verify that a blocked person cannot challenge, follow or send interactions and disappears from friend lists.
- [ ] [D56 · Notification system](MASTER-BUILD-SPEC-2026-08.md#L5653-L5669)
  - [ ] [L5655-5659](MASTER-BUILD-SPEC-2026-08.md#L5655-L5659) · August requirement — Set independent notification preferences for streaks, challenges, friend requests and achievements.
  - [ ] [L5660-5666](MASTER-BUILD-SPEC-2026-08.md#L5660-L5666) · X099.5 — Give dynasty events, transfer offers and career events separate settings. Avoid repeated alerts.
- [ ] [D57 · Save UI](MASTER-BUILD-SPEC-2026-08.md#L5670-L5691)
  - [ ] [L5672-5676](MASTER-BUILD-SPEC-2026-08.md#L5672-L5676) · D01.3 / D03.5 — Show game, save name, club or athlete and season together when selecting a slot.
  - [ ] [L5677-5679](MASTER-BUILD-SPEC-2026-08.md#L5677-L5679) · D01.5 / X117.2 / X003.1 / X003.6 — Keep last played, progress and last result distinct from the time the save was written.
  - [ ] [L5681-5684](MASTER-BUILD-SPEC-2026-08.md#L5681-L5684) · D01.1 / D84.1 / X117.3 — Continue, rename and duplicate independently. A branch should resume from the selected slot with its pending decision.
  - [ ] [L5685-5688](MASTER-BUILD-SPEC-2026-08.md#L5685-L5688) · D01.3 — Keep archive and deletion separate. Confirm deletion and verify that cancelling leaves every slot untouched.
- [ ] [D58 · Save recovery](MASTER-BUILD-SPEC-2026-08.md#L5692-L5704)
  - [ ] [L5694-5699](MASTER-BUILD-SPEC-2026-08.md#L5694-L5699) · D84.4 — Retain validation, versioning, atomic writes, rollback and a recoverable backup for each long career.
  - [ ] [L5701](MASTER-BUILD-SPEC-2026-08.md#L5701) · D84.4 — Simulate an interrupted or refused write before replacing the last known valid save.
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
  - [ ] [L5783-5790](MASTER-BUILD-SPEC-2026-08.md#L5783-L5790) · D83.5 — Reuse type, spacing, card corners, buttons, chips, tables and tabs across pages. Check them with scaled text.
  - [ ] [L5791-5798](MASTER-BUILD-SPEC-2026-08.md#L5791-L5798) · D83.3 / D83.4 — Use shared dialogs, tooltips, stat displays, badges, status colors and animation timing. Check high contrast and reduced motion.
- [ ] [D64 · Sports visual language](MASTER-BUILD-SPEC-2026-08.md#L5802-L5819)
  - [ ] [L5804-5816](MASTER-BUILD-SPEC-2026-08.md#L5804-L5816) · August requirement — Keep a common brand with distinct accents for soccer, basketball, football, baseball, hockey, WNBA, college, racing, tennis and golf.
- [ ] [D65 · Iconography](MASTER-BUILD-SPEC-2026-08.md#L5820-L5829)
  - [ ] [L5822-5826](MASTER-BUILD-SPEC-2026-08.md#L5822-L5826) · August requirement — Use one icon family. Add a label or accessible explanation wherever the meaning of an icon is unclear.
- [ ] [D66 · Table design](MASTER-BUILD-SPEC-2026-08.md#L5830-L5841)
  - [ ] [L5832-5835](MASTER-BUILD-SPEC-2026-08.md#L5832-L5835) · X005.6 / D83.5 — Align numeric columns. Keep headers readable and allow horizontal scrolling on a phone even when the player chooses more columns.
  - [ ] [L5836-5838](MASTER-BUILD-SPEC-2026-08.md#L5836-L5838) · D83.4 — Highlight the relevant row, retain a clear status and limit abbreviations, including in high contrast.
- [ ] [D67 · Match center mobile](MASTER-BUILD-SPEC-2026-08.md#L5842-L5855)
  - [ ] [L5844-5850](MASTER-BUILD-SPEC-2026-08.md#L5844-L5850) · D40.2 / D40.5 / D40.6 — Check the scoreboard, timeline, key statistics, lineup, substitutions and tabs together in mobile match play.
  - [ ] [L5852](MASTER-BUILD-SPEC-2026-08.md#L5852) · X005.6 — Avoid squeezing the full table into the phone viewport. Keep extra columns available.
- [ ] [D68 · Club Manager mobile](MASTER-BUILD-SPEC-2026-08.md#L5856-L5867)
  - [ ] [L5858-5864](MASTER-BUILD-SPEC-2026-08.md#L5858-L5864) · D83.5 / D83.6 — Give Club Manager mobile bottom navigation, a sticky action area, expandable cards and tabs for dense views. Preserve access to the actions without dragging or shrinking text.
- [ ] [D69 · Player profile component](MASTER-BUILD-SPEC-2026-08.md#L5868-L5886)
  - [ ] [L5870-5875](MASTER-BUILD-SPEC-2026-08.md#L5870-L5875) · August requirement — Use a shared player card with an avatar or image, name, team, position and age.
  - [ ] [L5876-5883](MASTER-BUILD-SPEC-2026-08.md#L5876-L5883) · X004.1 — Show rating, status, country and quick statistics, with access to the same player details wherever the card appears.
- [ ] [D70 · Team profile component](MASTER-BUILD-SPEC-2026-08.md#L5887-L5899)
  - [ ] [L5889-5896](MASTER-BUILD-SPEC-2026-08.md#L5889-L5896) · August requirement — Use a common team card with crest, name, country, league, record, current form and key players.
- [ ] [D71 · Flag component](MASTER-BUILD-SPEC-2026-08.md#L5900-L5913)
  - [ ] [L5902-5910](MASTER-BUILD-SPEC-2026-08.md#L5902-L5910) · August requirement — Use one CountryFlag component with country code and name, size, a visible name toggle and accessible text on every page.
- [ ] [D72 · Player position compatibility](MASTER-BUILD-SPEC-2026-08.md#L5914-L5926)
  - [ ] [L5916-5920](MASTER-BUILD-SPEC-2026-08.md#L5916-L5920) · X005.2 — Store primary, secondary and historical positions separately, with a strict or permissive compatibility mode.
  - [ ] [L5922-5923](MASTER-BUILD-SPEC-2026-08.md#L5922-L5923) · D73.3 — Limit strict eligibility to primary and verified secondary positions. Permit configurable compatibility for fantasy games.
- [ ] [D73 · Player eligibility](MASTER-BUILD-SPEC-2026-08.md#L5927-L5940)
  - [ ] [L5929-5937](MASTER-BUILD-SPEC-2026-08.md#L5929-L5937) · D73.3 / X081.5 — Recalculate eligibility by sport, era, team, position, active status and game restrictions so stale options cannot survive a change.
- [ ] [D74 · Current era roster policy](MASTER-BUILD-SPEC-2026-08.md#L5941-L5951)
  - [ ] [L5943-5946](MASTER-BUILD-SPEC-2026-08.md#L5943-L5946) · August requirement — For current rosters, keep the refresh date, source version and effective date together.
  - [ ] [L5948](MASTER-BUILD-SPEC-2026-08.md#L5948) · D03.1 — Check that a failed historical roster load cannot fall back to a modern squad.
- [ ] [D75 · Sports data fallbacks](MASTER-BUILD-SPEC-2026-08.md#L5952-L5960)
  - [ ] [L5954-5957](MASTER-BUILD-SPEC-2026-08.md#L5954-L5957) · August requirement — Use a verified cache when a data source goes offline. Flag stale records where appropriate and never fabricate missing facts.
- [ ] [D76 · Competition rule test suite](MASTER-BUILD-SPEC-2026-08.md#L5961-L5976)
  - [ ] [L5963-5971](MASTER-BUILD-SPEC-2026-08.md#L5963-L5971) · X032.2 / D43.2 / D43.5 — Test team and round counts, home and away legs, qualifying, tie resolution, knockout progression and elimination.
  - [ ] [L5973](MASTER-BUILD-SPEC-2026-08.md#L5973) · D03.1 / X032.2 — Store known historical season fixtures for repeatable rule tests.
- [ ] [D77 · Football competition examples](MASTER-BUILD-SPEC-2026-08.md#L5977-L5990)
  - [ ] [L5979-5983](MASTER-BUILD-SPEC-2026-08.md#L5979-L5983) · X032.2 / X032.3 — Verify group and league phase editions in both the Champions League and the Europa League.
  - [ ] [L5984-5987](MASTER-BUILD-SPEC-2026-08.md#L5984-L5987) · D43.3 / D43.4 / X032.1 — Test a domestic league and cup, relegation and promotion, and a knockout tie played over two legs.
- [ ] [D78 · Custom league and god mode](MASTER-BUILD-SPEC-2026-08.md#L5991-L6010)
  - [ ] [L5993-5996](MASTER-BUILD-SPEC-2026-08.md#L5993-L5996) · D81.2 / D81.4 / D81.5 — Move clubs between competitions in a custom league and set competition size and schedule.
  - [ ] [L5997-6001](MASTER-BUILD-SPEC-2026-08.md#L5997-L6001) · X112.3 / X112.4 — Set points, qualification, relegation, cup selection and transfer rules for the custom league.
  - [ ] [L6003-6007](MASTER-BUILD-SPEC-2026-08.md#L6003-L6007) · X113.2 / D81.1 — In God mode allow free transfers, roster edits, custom league structures and editable money.
- [ ] [D79 · Era selector](MASTER-BUILD-SPEC-2026-08.md#L6011-L6030)
  - [ ] [L6013-6022](MASTER-BUILD-SPEC-2026-08.md#L6013-L6022) · D03.1 — Offer Current, Historical and Custom. Allow selection by the 2000s, 2010s, 2020s or a specific season.
  - [ ] [L6024-6027](MASTER-BUILD-SPEC-2026-08.md#L6024-L6027) · D03.1 / X004.6 — Warn that data depth varies by era. Disclose gaps and never silently substitute current data.
- [ ] [D80 · Club Manager academy loop](MASTER-BUILD-SPEC-2026-08.md#L6031-L6046)
  - [ ] [L6033-6037](MASTER-BUILD-SPEC-2026-08.md#L6033-L6037) · D29.1 / D14.1 / X029.4 / X029.5 — Scout a region, generate prospects, inspect ranges, invite a trial and evaluate the player.
  - [ ] [L6038-6041](MASTER-BUILD-SPEC-2026-08.md#L6038-L6041) · X029.6 / X029.7 / D29.4 — Sign and develop a prospect. Follow promotions, loans and sales, retaining growth history after a move.
  - [ ] [L6043](MASTER-BUILD-SPEC-2026-08.md#L6043) · D14.1 — Keep a range while scout knowledge is limited. Check how confidence changes with another observation.
- [ ] [D81 · Youth generation](MASTER-BUILD-SPEC-2026-08.md#L6047-L6062)
  - [ ] [L6049-6057](MASTER-BUILD-SPEC-2026-08.md#L6049-L6057) · X029.4 / D14.1 — Each generated player needs a unique ID, name, age, position, personality, two ability ranges and development traits.
  - [ ] [L6059](MASTER-BUILD-SPEC-2026-08.md#L6059) · August requirement — Keep fictional status clear on every screen where a generated prospect can appear.
- [ ] [D82 · Staff market](MASTER-BUILD-SPEC-2026-08.md#L6063-L6072)
  - [ ] [L6065-6067](MASTER-BUILD-SPEC-2026-08.md#L6065-L6067) · D26.1 / D26.5 — At month and season boundaries, check offers for staff, poaching, replacement and unattached staff entering the hiring pool.
  - [ ] [L6068-6069](MASTER-BUILD-SPEC-2026-08.md#L6068-L6069) · D26.3 / D26.6 — Update staff salaries and reputation. Reconcile the wage budget and candidate history.
- [ ] [D83 · Manager market](MASTER-BUILD-SPEC-2026-08.md#L6073-L6085)
  - [ ] [L6075-6077](MASTER-BUILD-SPEC-2026-08.md#L6075-L6077) · D26.2 / D27.5 — Compare managerial reputation and preferred tactics with a vacancy and the club’s style of play.
  - [ ] [L6078-6080](MASTER-BUILD-SPEC-2026-08.md#L6078-L6080) · August requirement — Keep manager wage demands, club preferences and job history through changes of employer.
  - [ ] [L6082](MASTER-BUILD-SPEC-2026-08.md#L6082) · D26.2 — Verify AI hiring uses the actual club and candidate fit, including a vacancy with no good fit.
- [ ] [D84 · Career retirement](MASTER-BUILD-SPEC-2026-08.md#L6086-L6103)
  - [ ] [L6088-6094](MASTER-BUILD-SPEC-2026-08.md#L6088-L6094) · D46.3 / X024.1 — Test voluntary exits, aging, repeated injuries, low ability, reputation and new offers as separate influences on a retirement decision.
  - [ ] [L6096-6100](MASTER-BUILD-SPEC-2026-08.md#L6096-L6100) · X024.4 / X024.8 / X034.6 — Generate a retirement article and reconcile legacy, career statistics and honors against the saved playing record.
- [ ] [D85 · Soccer Career life events](MASTER-BUILD-SPEC-2026-08.md#L6104-L6125)
  - [ ] [L6106-6108](MASTER-BUILD-SPEC-2026-08.md#L6106-L6108) · D65.1 / D66.6 / X093.8 — Include family and friendship events in Soccer Career. Prior commitments and shared memories should inform the next event.
  - [ ] [L6109-6110](MASTER-BUILD-SPEC-2026-08.md#L6109-L6110) · D67.1 / D67.4 / D67.6 — Include fictional media scandals and endorsement decisions. Check reputation and partnership consequences.
  - [ ] [L6111-6112](MASTER-BUILD-SPEC-2026-08.md#L6111-L6112) · D14.4 / D67.2 — Track injuries and transfer rumors as distinct events. Give the player a way to respond to a false rumor.
  - [ ] [L6113-6114](MASTER-BUILD-SPEC-2026-08.md#L6113-L6114) · D66.4 / D67.6 — Test manager conflicts and fan support independently. Preserve consequences for later relationships.
  - [ ] [L6115](MASTER-BUILD-SPEC-2026-08.md#L6115) · D21.3 / D21.4 — Apply the life event requirements to a national selection, including the decision and club consequences.
  - [ ] [L6116](MASTER-BUILD-SPEC-2026-08.md#L6116) · D68.1 / D68.6 — Tie financial events to available income and lasting obligations.
  - [ ] [L6118-6122](MASTER-BUILD-SPEC-2026-08.md#L6118-L6122) · August requirement — Every life event needs a trigger, options, consequences and a cooldown when appropriate. Reopening a save must not apply the same decision twice.
- [ ] [D86 · Life choice safety](MASTER-BUILD-SPEC-2026-08.md#L6126-L6133)
  - [ ] [L6128-6129](MASTER-BUILD-SPEC-2026-08.md#L6128-L6129) · August requirement — Keep consequences visible in sensitive life events. Omit instructions for illegal drug use and self-harm.
  - [ ] [L6130](MASTER-BUILD-SPEC-2026-08.md#L6130) · August requirement — Make safe choices viable. Avoid a progression path that rewards the player only for taking dangerous actions.
- [ ] [D87 · Career fame](MASTER-BUILD-SPEC-2026-08.md#L6134-L6146)
  - [ ] [L6136-6139](MASTER-BUILD-SPEC-2026-08.md#L6136-L6139) · X100.3 / X100.8 / D45.6 — Check sponsorship interest, coverage and supporter expectations at the same level of performance with different levels of fame.
  - [ ] [L6140-6143](MASTER-BUILD-SPEC-2026-08.md#L6140-L6143) · D67.2 / D67.6 — Test transfer interest, scrutiny and the chance of an unfavorable headline as fame changes.
- [ ] [D88 · Career social media](MASTER-BUILD-SPEC-2026-08.md#L6147-L6159)
  - [ ] [L6149-6154](MASTER-BUILD-SPEC-2026-08.md#L6149-L6154) · D45.2 / D45.6 / D67.6 / X099.7 / X100.7 — Label the social feed as part of the simulation. Include fan praise and criticism, teammate responses and transfer rumors.
  - [ ] [L6156](MASTER-BUILD-SPEC-2026-08.md#L6156) · August requirement — Keep fictional posts separate from sourced quotations. Never attribute invented remarks to a real person as fact.
- [ ] [D89 · Career brand](MASTER-BUILD-SPEC-2026-08.md#L6160-L6172)
  - [ ] [L6162-6163](MASTER-BUILD-SPEC-2026-08.md#L6162-L6163) · D65.4 / X100.3 — Distinguish agreeing to a sponsorship from fulfilling its commitments and receiving payment.
  - [ ] [L6164-6165](MASTER-BUILD-SPEC-2026-08.md#L6164-L6165) · X014.1 / X014.5 / X014.6 — Keep boot and apparel deals distinct from visual equipment choices. A change of outfit alone does not establish a commercial agreement.
  - [ ] [L6166-6166](MASTER-BUILD-SPEC-2026-08.md#L6166) · X100.3 / X100.8 — Track approval, publication and audience response for commercial social posts.
  - [ ] [L6167-6167](MASTER-BUILD-SPEC-2026-08.md#L6167) · August requirement — Test business investments separately from endorsements. In Soccer Career, compare the displayed trade, both fees, the remaining cash and the statement after a purchase and sale. Retain other business opportunities for review.
  - [ ] [L6169-6169](MASTER-BUILD-SPEC-2026-08.md#L6169) · August requirement — Use fictional sponsors where licensing has not been established. Preserve this distinction in the offer, news and career history.
- [ ] [D90 · Player career legacy](MASTER-BUILD-SPEC-2026-08.md#L6173-L6190)
  - [ ] [L6175-6182](MASTER-BUILD-SPEC-2026-08.md#L6175-L6182) · X024.8 / X034.6 / X033.8 — Reconcile games, goals, assists, trophies, awards, clubs and national records with the retirement summary.
  - [ ] [L6183-6187](MASTER-BUILD-SPEC-2026-08.md#L6183-L6187) · X024.8 / D22.4 — Keep wealth, fan reputation and rivalries in the career summary alongside sporting highlights.
- [ ] [D91 · College dynasty atmosphere](MASTER-BUILD-SPEC-2026-08.md#L6191-L6205)
  - [ ] [L6193-6197](MASTER-BUILD-SPEC-2026-08.md#L6193-L6197) · X052.6 / X053.3 — Use rivalry intensity, home advantage, student enthusiasm and blackout or whiteout events to calculate college atmosphere.
  - [ ] [L6198-6202](MASTER-BUILD-SPEC-2026-08.md#L6198-L6202) · August requirement — Track attendance and donor and media interest separately. Show the size and cause of the atmosphere modifier.
- [ ] [D92 · College recruiting](MASTER-BUILD-SPEC-2026-08.md#L6206-L6225)
  - [ ] [L6208-6214](MASTER-BUILD-SPEC-2026-08.md#L6208-L6214) · D53.1 / D53.3 / X052.2 — Show recruiting stars, position, region, academics, interest and expected NIL compensation. Check how each one affects the pitch.
  - [ ] [L6215-6216](MASTER-BUILD-SPEC-2026-08.md#L6215-L6216) · D14.1 — Retain recruit personality and development history through signing. Compare progression with the scouting projection.
  - [ ] [L6218-6222](MASTER-BUILD-SPEC-2026-08.md#L6218-L6222) · X052.1 — Test individual and combined recruiting filters for region, position, scheme fit and minimum stars.
- [ ] [D93 · CFB custom schedule](MASTER-BUILD-SPEC-2026-08.md#L6226-L6238)
  - [ ] [L6228-6233](MASTER-BUILD-SPEC-2026-08.md#L6228-L6233) · X053.3 / X053.5 — Protect rivalries and conference dates while selecting nonconference opponents. Show schedule strength and record future commitments.
  - [ ] [L6235](MASTER-BUILD-SPEC-2026-08.md#L6235) · X112.6 — Reject impossible college schedules under the active league rules, including conflicts with previously agreed dates.
- [ ] [D94 · College TV rights](MASTER-BUILD-SPEC-2026-08.md#L6239-L6251)
  - [ ] [L6241-6246](MASTER-BUILD-SPEC-2026-08.md#L6241-L6246) · August requirement — A college media contract changes revenue, exposure, game windows and recruiting. Show conflicts before acceptance.
  - [ ] [L6248](MASTER-BUILD-SPEC-2026-08.md#L6248) · August requirement — Use fictional network names for partners without a license.
- [ ] [D95 · Academic system](MASTER-BUILD-SPEC-2026-08.md#L6252-L6259)
  - [ ] [L6254-6256](MASTER-BUILD-SPEC-2026-08.md#L6254-L6256) · D54.1 / D54.2 / X051.2 / X051.7 — Limit optional grade and eligibility decisions to fictional students. Describe academic support and consequences respectfully.
- [ ] [D96 · NBA career interactive loop](MASTER-BUILD-SPEC-2026-08.md#L6260-L6278)
  - [ ] [L6262-6266](MASTER-BUILD-SPEC-2026-08.md#L6262-L6266) · D17.2 / D19.1 / D19.3 — NBA training and games affect the player’s role. Coach conversations should reflect the last game and any earlier role agreement.
  - [ ] [L6267-6269](MASTER-BUILD-SPEC-2026-08.md#L6267-L6269) · D20.4 / D67.1 / D67.4 — Make player contracts, media answers and endorsements separate decisions with lasting financial or reputation effects.
  - [ ] [L6271-6275](MASTER-BUILD-SPEC-2026-08.md#L6271-L6275) · X035.4 / X036.1 / X036.2 / X037.1 — In NBA Career let the player shoot, defend, dribble and run a pick-and-roll. Carry each result into the active possession.
- [ ] [D97 · NFL career interactive loop](MASTER-BUILD-SPEC-2026-08.md#L6279-L6299)
  - [ ] [L6281-6285](MASTER-BUILD-SPEC-2026-08.md#L6281-L6285) · X042.4 / X043.3 — In NFL Career connect quarterback reads and throw timing to route timing and catch outcomes.
  - [ ] [L6286-6287](MASTER-BUILD-SPEC-2026-08.md#L6286-L6287) · X044.3 / X045.5 — Give the player direct control over defensive positioning and kicking in appropriate NFL roles.
  - [ ] [L6289-6292](MASTER-BUILD-SPEC-2026-08.md#L6289-L6292) · X050.4 / X050.7 / D54.6 / X049.8 — Continue a high school or college player into the draft and a real competition for a roster spot.
  - [ ] [L6293-6296](MASTER-BUILD-SPEC-2026-08.md#L6293-L6296) · X048.7 / D18.5 / D22.4 — Carry contract decisions and injuries through playoff selection. Include postseason performance in the NFL career legacy.
- [ ] [D98 · MLB career interactive loop](MASTER-BUILD-SPEC-2026-08.md#L6300-L6317)
  - [ ] [L6302-6306](MASTER-BUILD-SPEC-2026-08.md#L6302-L6306) · X055.1 / X054.2 / X056.5 / X055.7 — Give MLB players actions at bat, on the mound, in the field and on the bases. Resolve the runners and score from the play.
  - [ ] [L6308-6311](MASTER-BUILD-SPEC-2026-08.md#L6308-L6311) · X057.4 / D55.1 / X057.3 / D55.2 — Track a drafted MLB player through minor league assignments and the first call-up. Track major league service by the applicable roster rules.
  - [ ] [L6312-6314](MASTER-BUILD-SPEC-2026-08.md#L6312-L6314) · X057.6 / D55.5 / D22.1 — Give MLB players distinct contract, arbitration and free agency decisions. Retain awards through a change of club and retirement.
- [ ] [D99 · NHL career interactive loop](MASTER-BUILD-SPEC-2026-08.md#L6318-L6336)
  - [ ] [L6320-6325](MASTER-BUILD-SPEC-2026-08.md#L6320-L6325) · D57.5 / X060.5 / X061.2 / X061.4 — Play NHL shifts with skating, shooting, passing and defending. Give goalies their own shot and rebound decisions.
  - [ ] [L6327-6331](MASTER-BUILD-SPEC-2026-08.md#L6327-L6331) · X062.8 / D58.5 / X062.1 / D58.2 — Trace an NHL prospect from the draft through minor league assignments. Respect contract clauses on trades.
  - [ ] [L6332-6333](MASTER-BUILD-SPEC-2026-08.md#L6332-L6333) · D43.3 / D46.1 — Record the player’s playoff results and awards for each NHL season.
- [ ] [D100 · WNBA career](MASTER-BUILD-SPEC-2026-08.md#L6337-L6351)
  - [ ] [L6339-6343](MASTER-BUILD-SPEC-2026-08.md#L6339-L6343) · August requirement — Check WNBA roster, schedule, draft and contract rules separately on the common career engine.
  - [ ] [L6344-6348](MASTER-BUILD-SPEC-2026-08.md#L6344-L6348) · X112.8 — Cover travel, postseason and individual awards with WNBA rules for the saved season. Retain the rules edition on reload.
- [ ] [D101 · Universal draft engine UI](MASTER-BUILD-SPEC-2026-08.md#L6352-L6373)
  - [ ] [L6354-6358](MASTER-BUILD-SPEC-2026-08.md#L6354-L6358) · X110.2 / X110.4 — The draft header must keep round, pick, clock and remaining budget accurate after every selection.
  - [ ] [L6360-6370](MASTER-BUILD-SPEC-2026-08.md#L6360-L6370) · August requirement — Make the player pool searchable, sortable and filterable. Show the current roster beside it and confirm a selection in the footer.
- [ ] [D102 · Card engine](MASTER-BUILD-SPEC-2026-08.md#L6374-L6394)
  - [ ] [L6376-6384](MASTER-BUILD-SPEC-2026-08.md#L6376-L6384) · X080.2 / X080.7 — Retain the card’s sport, player, season, type, rarity, rating, image and serial or cosmetic identifier. Distinguish editions of one player.
  - [ ] [L6386-6389](MASTER-BUILD-SPEC-2026-08.md#L6386-L6389) · X080.3 / X080.8 — Check ownership, duplicates and set completion independently. A duplicate may increase quantity without completing a missing slot.
  - [ ] [L6391](MASTER-BUILD-SPEC-2026-08.md#L6391) · August requirement — Do not assign or advertise cash value for collection cards.
- [ ] [D103 · Pack engine](MASTER-BUILD-SPEC-2026-08.md#L6395-L6406)
  - [ ] [L6397-6400](MASTER-BUILD-SPEC-2026-08.md#L6397-L6400) · August requirement — Validate the card count, rarity probabilities and any guaranteed slot types for every pack.
  - [ ] [L6402-6403](MASTER-BUILD-SPEC-2026-08.md#L6402-L6403) · August requirement — Only the server chooses the pack contents. The client animates that result and cannot replace it during a retry.
- [ ] [D104 · Pack animation](MASTER-BUILD-SPEC-2026-08.md#L6407-L6423)
  - [ ] [L6409-6415](MASTER-BUILD-SPEC-2026-08.md#L6409-L6415) · August requirement — Show the pack entering, wait for the open action, then show the backdrop, silhouette, rarity cue and reveal.
  - [ ] [L6416-6420](MASTER-BUILD-SPEC-2026-08.md#L6416-L6420) · August requirement — Reveal the player and stats before showing the collection update. Skipping the animation must preserve the exact server reward.
- [ ] [D105 · Sports Bingo server logic](MASTER-BUILD-SPEC-2026-08.md#L6424-L6436)
  - [ ] [L6426-6431](MASTER-BUILD-SPEC-2026-08.md#L6426-L6431) · D73.6 — Generate boards on the server. Return the same puzzle identifier, board and pack seed to all eligible players for a replay.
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
  - [ ] [L6505-6512](MASTER-BUILD-SPEC-2026-08.md#L6505-L6512) · X091.1 / X091.2 — Store room ID, join code, host, mode, configuration, status and participants together.
  - [ ] [L6513-6517](MASTER-BUILD-SPEC-2026-08.md#L6513-L6517) · X091.2 — Track room creation, start and end times and reject expired join codes.
- [ ] [D111 · Multiplayer anti-cheat](MASTER-BUILD-SPEC-2026-08.md#L6521-L6533)
  - [ ] [L6523-6530](MASTER-BUILD-SPEC-2026-08.md#L6523-L6530) · X110.2 / X110.4 / X110.5 — Have the server decide timers, picks, budgets, availability and results. Clients display the accepted state.
- [ ] [D112 · Chat safety](MASTER-BUILD-SPEC-2026-08.md#L6534-L6547)
  - [ ] [L6536-6539](MASTER-BUILD-SPEC-2026-08.md#L6536-L6539) · X115.3 / X115.4 / X115.5 — Include report, block and mute actions with any chat feature.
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
  - [ ] [L6634-6639](MASTER-BUILD-SPEC-2026-08.md#L6634-L6639) · X013.3 / X013.4 — Customize face, hair, beard, skin tone and eyes.
  - [ ] [L6640-6644](MASTER-BUILD-SPEC-2026-08.md#L6640-L6644) · X013.6 — Add clothing, accessories and colors. Keep avatar identity distinct from real athletes.
- [ ] [D119 · Animated profile](MASTER-BUILD-SPEC-2026-08.md#L6648-L6660)
  - [ ] [L6650-6657](MASTER-BUILD-SPEC-2026-08.md#L6650-L6657) · D83.3 — Include options for breathing, blinks, expressions, celebrations and sport poses. Honor reduced motion.
- [ ] [D120 · Profile cosmetics](MASTER-BUILD-SPEC-2026-08.md#L6661-L6673)
  - [ ] [L6663-6670](MASTER-BUILD-SPEC-2026-08.md#L6663-L6670) · X090.8 — Earn profile banners, frames, titles, badges and backgrounds through play.
- [ ] [D121 · Sharing](MASTER-BUILD-SPEC-2026-08.md#L6674-L6684)
  - [ ] [L6676-6681](MASTER-BUILD-SPEC-2026-08.md#L6676-L6681) · D75.6 — Offer short text, result card and a link for every result. Open the correct result or challenge without private data.
- [ ] [D122 · Invite flow](MASTER-BUILD-SPEC-2026-08.md#L6685-L6698)
  - [ ] [L6687-6695](MASTER-BUILD-SPEC-2026-08.md#L6687-L6695) · D80.5 — Preserve the invitation to beat a score, the landing result, challenge, playthrough, recipient result and return challenge.
- [ ] [D123 · Friend leaderboard](MASTER-BUILD-SPEC-2026-08.md#L6699-L6714)
  - [ ] [L6701-6705](MASTER-BUILD-SPEC-2026-08.md#L6701-L6705) · August requirement — Filter the friends leaderboard by day, week, season and game.
  - [ ] [L6707-6711](MASTER-BUILD-SPEC-2026-08.md#L6707-L6711) · August requirement — Show avatar, safe username, score and change of rank for friends.
- [ ] [D124 · Platform search](MASTER-BUILD-SPEC-2026-08.md#L6715-L6727)
  - [ ] [L6717-6724](MASTER-BUILD-SPEC-2026-08.md#L6717-L6724) · D02.1 / X002.1 — Search games, sports, players, teams and leagues without leaking internal admin data.
- [ ] [D125 · Sport search](MASTER-BUILD-SPEC-2026-08.md#L6728-L6738)
  - [ ] [L6730-6732](MASTER-BUILD-SPEC-2026-08.md#L6730-L6732) · D02.1 — Look up NBA and find its games, teams, players and news.
  - [ ] [L6734-6735](MASTER-BUILD-SPEC-2026-08.md#L6734-L6735) · D05.6 — Look up Barcelona and find its club page, games, owned saves and history. Exclude other users’ saves.
- [ ] [D126 · Notification preferences](MASTER-BUILD-SPEC-2026-08.md#L6739-L6756)
  - [ ] [L6741-6748](MASTER-BUILD-SPEC-2026-08.md#L6741-L6748) · D32.6 — Support notification preferences for daily games, streaks, challenges, saves, transfers, careers and friends.
  - [ ] [L6750-6753](MASTER-BUILD-SPEC-2026-08.md#L6750-L6753) · August requirement — Keep in-app notices, supported push channels and compliant opt-in email separate.
- [ ] [D127 · Legal/safety checkpoints](MASTER-BUILD-SPEC-2026-08.md#L6757-L6771)
  - [ ] [L6759-6762](MASTER-BUILD-SPEC-2026-08.md#L6759-L6762) · August requirement — Review current privacy and terms pages, including consent behavior where applicable, before launch.
  - [ ] [L6763-6766](MASTER-BUILD-SPEC-2026-08.md#L6763-L6766) · X115.5 / X115.8 — Check usage rights, ad placement, moderation and data retention before launch.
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
  - [ ] [L6868-6875](MASTER-BUILD-SPEC-2026-08.md#L6868-L6875) · X001.2 / D01.1 — For every game compare new and returning visits, guests and accounts, phones and desktops, including a slow connection.
  - [ ] [L6876-6879](MASTER-BUILD-SPEC-2026-08.md#L6876-L6879) · D01.1 / D77.5 — Verify refresh, tab closure, repeated input and browser Back during play and after scoring.
  - [ ] [L6880-6884](MASTER-BUILD-SPEC-2026-08.md#L6880-L6884) · August requirement — Check invalid, maximum and empty inputs, an unusual valid answer and an unavailable data source.
- [ ] [D135 · QA test matrix for simulations](MASTER-BUILD-SPEC-2026-08.md#L6888-L6911)
  - [ ] [L6890-6895](MASTER-BUILD-SPEC-2026-08.md#L6890-L6895) · D01.1 / D08.5 / D46.6 — For each simulation create and load a save, advance a day, a week and a season, and reopen the result.
  - [ ] [L6896-6900](MASTER-BUILD-SPEC-2026-08.md#L6896-L6900) · D08.4 / D46.5 / D14.4 / D46.3 — Test open and closed windows, an expiring contract, an injury and a retirement in the same career.
  - [ ] [L6901-6903](MASTER-BUILD-SPEC-2026-08.md#L6901-L6903) · D43.4 / D47.5 / D47.6 — Verify promotion, relegation and cup advancement with the final table and next competition.
  - [ ] [L6904-6908](MASTER-BUILD-SPEC-2026-08.md#L6904-L6908) · X102.1 / D84.4 — Test a user dismissal, a staff firing, financial deficit, negative budget and recovery of damaged state.
- [ ] [D136 · QA test matrix for historical modes](MASTER-BUILD-SPEC-2026-08.md#L6912-L6930)
  - [ ] [L6914-6918](MASTER-BUILD-SPEC-2026-08.md#L6914-L6918) · D03.1 — Sample the 2000s, 2010s, 2020s and current starts separately.
  - [ ] [L6920-6927](MASTER-BUILD-SPEC-2026-08.md#L6920-L6927) · D03.1 / X113.7 — Verify clubs, rosters, rules, competition, managers, transfer context and schedule in each tested edition.
- [ ] [D137 · QA test matrix for leaderboards](MASTER-BUILD-SPEC-2026-08.md#L6931-L6946)
  - [ ] [L6933-6939](MASTER-BUILD-SPEC-2026-08.md#L6933-L6939) · D77.1 — Check leaderboard ties, equal scores, duplicate submissions, replays, midnight and time zones.
  - [ ] [L6940-6943](MASTER-BUILD-SPEC-2026-08.md#L6940-L6943) · X115.4 — Exercise invalid scores and blocked, renamed and deleted accounts.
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
  - [ ] [L7018](MASTER-BUILD-SPEC-2026-08.md#L7018) · X116.5 — Reconcile daily report counts with the queue for the same date and filters.
  - [ ] [L7019-7021](MASTER-BUILD-SPEC-2026-08.md#L7019-L7021) · August requirement — Show daily freshness, save errors and leaderboard anomalies. Link each count to the evidence behind it.
- [ ] [D143 · Owner dashboard, game view](MASTER-BUILD-SPEC-2026-08.md#L7025-L7039)
  - [ ] [L7027-7033](MASTER-BUILD-SPEC-2026-08.md#L7027-L7033) · August requirement — For each game, show starts, finishes, completion rate, mean duration, share rate and error rate.
  - [ ] [L7034-7035](MASTER-BUILD-SPEC-2026-08.md#L7034-L7035) · X116.3 — Reconcile per-game counts and most frequent reason, including footer submissions.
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
  - [ ] [L7094-7102](MASTER-BUILD-SPEC-2026-08.md#L7094-L7102) · D27.2 — Explain which action changed morale, finances, tactics, board opinion, fan sentiment or reputation.
- [ ] [D149 · Player agency](MASTER-BUILD-SPEC-2026-08.md#L7106-L7116)
  - [ ] [L7108-7113](MASTER-BUILD-SPEC-2026-08.md#L7108-L7113) · D80.1 / D80.2 — Where practical, test multiple viable strategies and solutions for each management mode.
- [ ] [D150 · Fail for a reason](MASTER-BUILD-SPEC-2026-08.md#L7117-L7131)
  - [ ] [L7119-7128](MASTER-BUILD-SPEC-2026-08.md#L7119-L7128) · August requirement — State why a deal failed. Distinguish valuation, interest, available funds, promised role and club refusal.
- [ ] [D151 · Difficulty rule](MASTER-BUILD-SPEC-2026-08.md#L7132-L7145)
  - [ ] [L7134-7142](MASTER-BUILD-SPEC-2026-08.md#L7134-L7142) · D03.3 / X001.5 — Vary uncertainty, opponent intelligence, time, budget, injuries and simulation volatility. A lower score multiplier alone is insufficient.
- [ ] [D152 · Never punish refresh](MASTER-BUILD-SPEC-2026-08.md#L7146-L7155)
  - [ ] [L7148-7152](MASTER-BUILD-SPEC-2026-08.md#L7148-L7152) · D01.1 / D77.1 / D77.5 — Refresh must preserve the save, dated puzzle and account. Verify that no result is counted again.
- [ ] [D153 · Server time](MASTER-BUILD-SPEC-2026-08.md#L7156-L7166)
  - [ ] [L7158-7163](MASTER-BUILD-SPEC-2026-08.md#L7158-L7163) · August requirement — Use server UTC for daily resets, transfer windows, auctions, room timers and idle rewards.
- [ ] [D154 · Mobile first for games](MASTER-BUILD-SPEC-2026-08.md#L7167-L7177)
  - [ ] [L7169-7174](MASTER-BUILD-SPEC-2026-08.md#L7169-L7174) · D83.6 / X011.6 — Test touch early, enlarge hit targets, remove hover dependency, respect safe areas and prevent unintended scrolling during gestures.
- [ ] [D155 · Accessibility first](MASTER-BUILD-SPEC-2026-08.md#L7178-L7183)
  - [ ] [L7180](MASTER-BUILD-SPEC-2026-08.md#L7180) · D83.3 / D83.4 / D83.5 — Test accessibility during component development, including reduced motion, contrast and text size.
- [ ] [D156 · Test happy and weird paths](MASTER-BUILD-SPEC-2026-08.md#L7184-L7196)
  - [ ] [L7186-7190](MASTER-BUILD-SPEC-2026-08.md#L7186-L7190) · X012.2 — Check the ordinary path, missing data, duplicate clicks and leaving during every action.
  - [ ] [L7191-7193](MASTER-BUILD-SPEC-2026-08.md#L7191-L7193) · D01.1 / D46.6 — Return after an interruption, a new season and a change to the underlying data source.
- [ ] [D157 · First milestone: platform shell](MASTER-BUILD-SPEC-2026-08.md#L7197-L7217)
  - [ ] [L7199-7207](MASTER-BUILD-SPEC-2026-08.md#L7199-L7207) · D79.6 — Verify the shared header, ticker, footer, account, profile, leaderboard and achievement system.
  - [ ] [L7208-7214](MASTER-BUILD-SPEC-2026-08.md#L7208-L7214) · X116.1 / X116.4 — Include reports, registry, data checks, analytics and search optimization. Verify the shared platform independently of new games.
- [ ] [D158 · Second milestone: Club Manager](MASTER-BUILD-SPEC-2026-08.md#L7218-L7236)
  - [ ] [L7220-7226](MASTER-BUILD-SPEC-2026-08.md#L7220-L7226) · D34.6 — Check Club Manager players and clubs, historical saves, transfers and contracts.
  - [ ] [L7227-7233](MASTER-BUILD-SPEC-2026-08.md#L7227-L7233) · D27.3 / D28.1 / D40.3 — Check staff, board, finances, competitions, tactics, match centre and save round trips.
- [ ] [D159 · Third milestone: Soccer Career](MASTER-BUILD-SPEC-2026-08.md#L7237-L7242)
  - [ ] [L7239](MASTER-BUILD-SPEC-2026-08.md#L7239) · August requirement — Retain the separate Soccer Career overhaul and follow the current priority order.
- [ ] [D160 · Fourth milestone: shared engines](MASTER-BUILD-SPEC-2026-08.md#L7243-L7248)
  - [ ] [L7245](MASTER-BUILD-SPEC-2026-08.md#L7245) · August requirement — Share the underlying Conquest, draft, card and interactive arcade systems.
- [ ] [D161 · Fifth milestone: expansion](MASTER-BUILD-SPEC-2026-08.md#L7249-L7260)
  - [ ] [L7251-7257](MASTER-BUILD-SPEC-2026-08.md#L7251-L7257) · August requirement — Keep WNBA, further sports, multiplayer, Sports Empire, tower defense and Sports Party in the expansion milestone.
- [ ] [D162 · Sixth milestone: personalization and social](MASTER-BUILD-SPEC-2026-08.md#L7261-L7271)
  - [ ] [L7263-7268](MASTER-BUILD-SPEC-2026-08.md#L7263-L7268) · D82.1 / D80.5 — Include friends, challenges, private leagues, seasonal events and a Hall of Fame in personalization and social work.
- [ ] [D163 · Final product quality gate](MASTER-BUILD-SPEC-2026-08.md#L7272-L7291)
  - [ ] [L7274-7278](MASTER-BUILD-SPEC-2026-08.md#L7274-L7278) · August requirement — Verify data accuracy, reliable saves, fair leaderboards and ticker reliability before platform sign-off.
  - [ ] [L7279-7283](MASTER-BUILD-SPEC-2026-08.md#L7279-L7283) · X116.1 — Check help, reports and scoring in every active game, flagship depth, mobile usability, useful search pages and ad placement clear of play.
  - [ ] [L7284-7286](MASTER-BUILD-SPEC-2026-08.md#L7284-L7286) · X115.7 / X116.5 — Verify moderation, administrator actions and operational monitoring.
  - [ ] [L7290](MASTER-BUILD-SPEC-2026-08.md#L7290) · August requirement — Retain separate portfolio reviews for potential reworks, ongoing support and new games.
- [ ] [E1 · Games to retire/rework](MASTER-BUILD-SPEC-2026-08.md#L7292-L7303)
  - [ ] [L7293-7297](MASTER-BUILD-SPEC-2026-08.md#L7293-L7297) · August requirement — Evaluate Overrated or Underrated, Tier List, Billion Dollar Game, Rebuild and Stadium Tycoon for rework. Preserve live games and saves during review.
  - [ ] [L7298-7302](MASTER-BUILD-SPEC-2026-08.md#L7298-L7302) · August requirement — Review Wonderkid Factory, Banker’s Offer, Player Stock Market, Fantasy Draft and Sign the Player for rework.
- [ ] [E2 · Games to maintain/expand](MASTER-BUILD-SPEC-2026-08.md#L7304-L7318)
  - [ ] [L7305-7308](MASTER-BUILD-SPEC-2026-08.md#L7305-L7308) · X109.4 / X109.8 / X108.6 — Retain and improve Soccer Grid, Connect 4, Connections and Footle.
  - [ ] [L7309-7313](MASTER-BUILD-SPEC-2026-08.md#L7309-L7313) · X108.2 — Maintain Career Quiz, Higher or Lower, Transfer Path, World XI and Missing XI.
  - [ ] [L7314-7317](MASTER-BUILD-SPEC-2026-08.md#L7314-L7317) · D73.3 / X107.8 — Retain Player Bingo, Clue Auction, Alphabet Sprint and Rarity.
- [ ] [E3 · New flagship candidates](MASTER-BUILD-SPEC-2026-08.md#L7319-L7331)
  - [ ] [L7320-7324](MASTER-BUILD-SPEC-2026-08.md#L7320-L7324) · D73.1 / D76.1 — Preserve the candidates NBA Stat Line, Soccer Conquest, Universal Draft, Sports Bingo and Search & Discard.
  - [ ] [L7325-7328](MASTER-BUILD-SPEC-2026-08.md#L7325-L7328) · August requirement — Retain Interactive Soccer, Sports Empire, tower defense and Sports Party as flagship candidates.
- [ ] [F · NBA Stat Line detailed spec](MASTER-BUILD-SPEC-2026-08.md#L7332-L7377)
  - [ ] [L7334-7342](MASTER-BUILD-SPEC-2026-08.md#L7334-L7342) · August requirement — Test NBA knowledge through Game Finder. Identify the player, opponent and, when required, the game or date from the line.
  - [ ] [L7344-7348](MASTER-BUILD-SPEC-2026-08.md#L7344-L7348) · August requirement — Match the player and season in Season Finder. In the aggregation mode combine five player-seasons to approximate a target.
  - [ ] [L7350-7354](MASTER-BUILD-SPEC-2026-08.md#L7350-L7354) · August requirement — Compare two users on proximity to one statistical profile. Restrict the historical pool to the chosen era.
  - [ ] [L7356-7368](MASTER-BUILD-SPEC-2026-08.md#L7356-L7368) · August requirement — Weight points, rebounds, assists, steals, blocks, field goal percentage, three-point percentage and free throw percentage separately by mode.
  - [ ] [L7370-7374](MASTER-BUILD-SPEC-2026-08.md#L7370-L7374) · August requirement — Show overall similarity, a bar for each component, exactness and rank.
- [ ] [G · Universal position compatibility matrix](MASTER-BUILD-SPEC-2026-08.md#L7378-L7414)
  - [ ] [L7380-7388](MASTER-BUILD-SPEC-2026-08.md#L7380-L7388) · D23.1 — Use sport-specific eligibility. In soccer reserve goalkeeper for keepers and allow RWB or CB at RB only under permissive rules.
  - [ ] [L7390-7397](MASTER-BUILD-SPEC-2026-08.md#L7390-L7397) · D23.1 — Preserve the source options for RWB with RB, RM and RW, CB with DM and LB with LWB and LM. Test permissive placement separately.
  - [ ] [L7399-7406](MASTER-BUILD-SPEC-2026-08.md#L7399-L7406) · August requirement — Retain DM and AM for CM. Require player evidence for right-wing alternatives RM, RF or CF and left-wing alternatives LM, LF or CF.
  - [ ] [L7408-7411](MASTER-BUILD-SPEC-2026-08.md#L7408-L7411) · August requirement — Include CF at striker and require verified historical usage for every strict placement.
- [ ] [H · Player search/selection rule](MASTER-BUILD-SPEC-2026-08.md#L7415-L7434)
  - [ ] [L7417-7422](MASTER-BUILD-SPEC-2026-08.md#L7417-L7422) · X005.1 — Put exact names first. Show current team, primary position, flag and active status.
  - [ ] [L7424-7431](MASTER-BUILD-SPEC-2026-08.md#L7424-L7431) · X005.2 — Combine era, sport, club, league and position filters. Keep Premier League players out of a La Liga list unless cross-league history applies.
- [ ] [I · Game result screen standard](MASTER-BUILD-SPEC-2026-08.md#L7435-L7457)
  - [ ] [L7437-7443](MASTER-BUILD-SPEC-2026-08.md#L7437-L7443) · D79.2 — Show a result headline, score, percentile or rank, experience, streak and earned badges.
  - [ ] [L7444-7447](MASTER-BUILD-SPEC-2026-08.md#L7444-L7447) · D75.6 / X116.1 — Offer sharing, replay, a related game and reporting from each result.
  - [ ] [L7449-7454](MASTER-BUILD-SPEC-2026-08.md#L7449-L7454) · X034.6 — Include a season recap, trophies, finances, manager or player development and a path to next season in long simulations.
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
  - [ ] [L7572-7578](MASTER-BUILD-SPEC-2026-08.md#L7572-L7578) · X116.1 — Block misleading ticker data, unstable or duplicate scoring, duplicate footers, missing help or reports and dead controls.
  - [ ] [L7579-7585](MASTER-BUILD-SPEC-2026-08.md#L7579-L7585) · August requirement — Block invented live results or quotes, unmoderated usernames, unlicensed images, ads covering controls, wagering and empty search pages.
- [ ] [O · Success definition](MASTER-BUILD-SPEC-2026-08.md#L7589-L7624)
  - [ ] [L7591-7599](MASTER-BUILD-SPEC-2026-08.md#L7591-L7599) · D02.1 — Check first-session comprehension, a clear daily activity on return, finding a sport within seconds and dozens of meaningful trivia games.
  - [ ] [L7601-7607](MASTER-BUILD-SPEC-2026-08.md#L7601-L7607) · D80.5 — Check long sessions in a save, direct friend challenges, persistent identity and timely real-world sport coverage.
  - [ ] [L7609-7615](MASTER-BUILD-SPEC-2026-08.md#L7609-L7615) · August requirement — Measure speed, accuracy, simulation depth, interface quality and confidence in the data.
  - [ ] [L7617-7621](MASTER-BUILD-SPEC-2026-08.md#L7617-L7621) · August requirement — Verify consistent navigation and identity across games and revenue placements that preserve play.
- [ ] [P · Owner's feature translation matrix](MASTER-BUILD-SPEC-2026-08.md#L7625-L7660)
  - [ ] [L7627-7632](MASTER-BUILD-SPEC-2026-08.md#L7627-L7632) · X013.3 — Map the live ticker, generated and moderated usernames, profile animation and flags to shared services.
  - [ ] [L7633-7638](MASTER-BUILD-SPEC-2026-08.md#L7633-L7638) · X113.7 / D81.1 / D27.1 / D67.6 — Retain original management and live information design, versioned eras, sandbox settings, staff and separate board, fan and player sentiment.
  - [ ] [L7639-7643](MASTER-BUILD-SPEC-2026-08.md#L7639-L7643) · D28.5 / D34.1 / D34.6 / D40.3 / D17.2 — Connect the finance ledger, multistage signings, match events, interactive drills and life decisions to game systems.
  - [ ] [L7644-7648](MASTER-BUILD-SPEC-2026-08.md#L7644-L7648) · D73.1 / D76.1 — Reuse career and manager logic across sports. Keep WNBA rules, territory maps, constrained pack bingo and Search & Discard selection distinct.
  - [ ] [L7649-7654](MASTER-BUILD-SPEC-2026-08.md#L7649-L7654) · August requirement — Retain idle progress, hero and tower play, party mini-games, search landing pages, ad placement and review of rights and moderation.
  - [ ] [L7655-7657](MASTER-BUILD-SPEC-2026-08.md#L7655-L7657) · August requirement — Check puzzle generation against verified answers, enforce rules with real consequences and run acceptance tests.
- [ ] [Q · Final build commandment](MASTER-BUILD-SPEC-2026-08.md#L7661-L7690)
  - [ ] [L7663-7669](MASTER-BUILD-SPEC-2026-08.md#L7663-L7669) · August requirement — Require accurate behavior, core stability and real data. Prefer one reusable engine for repeated requirements.
  - [ ] [L7671-7675](MASTER-BUILD-SPEC-2026-08.md#L7671-L7675) · D84.4 / D80.6 — Preserve long sessions, fair competitive results and clear separation of advertising from controls.
  - [ ] [L7677-7683](MASTER-BUILD-SPEC-2026-08.md#L7677-L7683) · D83.3 — Animate meaningful moments selectively. Retain historical facts and identify delayed feeds.
  - [ ] [L7685-7689](MASTER-BUILD-SPEC-2026-08.md#L7685-L7689) · X116.1 / X116.4 / X116.7 — Ensure administrators can find and act on errors. Assess quality, depth, return play and trust together.
