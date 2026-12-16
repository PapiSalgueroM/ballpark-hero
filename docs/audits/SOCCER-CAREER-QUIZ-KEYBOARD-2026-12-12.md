# Soccer Career Quiz keyboard dismissal

The Soccer Career Quiz used its last highlighted suggestion after Escape hid the list. In a mounted daily game, typing part of Alisson's name, highlighting it, dismissing it and pressing Enter wrote a win. In the earlier built app, the same actions consumed a wrong guess against the actual Ronaldinho daily puzzle. Both runs used the ordinary search input and the original active code. [Daily keyboard regression](../../src/test/careerQuizKeyboard.test.tsx)

The quiz now keeps the typed text and current guess count when Enter follows dismissal. Enter still accepts a typed guess when the search is active. The mounted regression verified a typed wrong guess, a valid selection and the committed daily records. The five existing Career Quiz alias tests and two UFC Division keyboard checks also passed. [Quiz search](../../src/pages/CareerGame.tsx) and [Related UFC findings](UFC-DIVISION-SEARCH-2026-12-12.md)

The exact built entry `index-BVMJXmpr.js` passed at 390 and 1280 pixels. Both runs kept zero guesses after dismissal, accepted a typed attempt and reopened its exact daily bytes. The preceding built entry `index-Hqo-GVdO.js` failed the same saved-byte check by recording a wrong guess.
