# MLB and NHL Front Office round opponents

The NHL Play round view had four saved fixtures for the current club and showed none of them before play. MLB already showed its six booked games alongside its bullpen plan. When all relief pitchers were unavailable, the plan and the six upcoming opponents disappeared together.

The shared round reader takes fixtures in the saved schedule order and reads the opponents' pregame regular-season records. NHL distinguishes regulation from overtime losses. MLB keeps the existing bullpen preview when it is available and displays its booked opponents when the staff plan cannot be used. Older seasons without the saved slate still open and play without guessing at their opponents. [Reader](../../src/lib/foRoundOpponentProfiles.ts) · [Upcoming round cases](../../src/test/foRoundOpponents.test.tsx)

All 32 focused cases passed across the shared profiles and existing MLB and NHL views. Boston's second-round preview used Edmonton, Chicago, St. Louis and Washington. The next round displayed Tampa Bay and Ottawa with separate overtime losses. The baseball case kept the original six games and active rotation controls. [Native check](../../scripts/qa/playFrontOfficeRoundOpponents.mjs)

On `index-BjrmjsGF.js`, all ten browser cases passed at 390 and 1280 pixels, including booked rounds in both sports, earlier seasons in both sports and the existing MLB bullpen. Each verified the saved result, upcoming fixture and exact reload. The unbooked control removed the actual schedule and reached the missing-opponents assertion. App types, Vite and all 15 site-output checks passed.
