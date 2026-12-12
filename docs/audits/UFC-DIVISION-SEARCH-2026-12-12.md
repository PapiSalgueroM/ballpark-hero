# UFC Division Run fighter search

Admin report `f9ef5176` arrived December 12 at 1:27:58 p.m. ET from `/ufc` in Division Run on `index-Bka413Vt.js`. It described an empty search and omitted the chosen division and name. An isolated browser used that exact published build at 1280 × 889 in America/Chicago. Every request was a static GET with cookies and game writes blocked. [UFC Guesser](https://douknowball.com/ufc)

The published Welterweight run saved 18 eligible fighters. The search exposed no roster before typing, and entering Jon Jones showed the generic “No fighters found” message. Searching for a fighter known to be in that saved division displayed the option, recorded the selected guess and reopened the same result on reload. Daily kept its prior save and Unlimited could search all divisions. This reproduces an empty search without a data outage in the tested case.

The candidate adds a Browse fighters button that reads the frozen pool in the current save. It shows every eligible fighter, excludes already solved fighters and current-round picks, and explains how to recover from an unmatched search. The guess budget and match rules use the existing game logic. All nine current division pools still round-trip through the existing save reader.

The published Combat Chain check reproduced a separate keyboard error. Escape closed a fighter suggestion, then Enter still submitted it and changed the score from 0 to 150. The same hidden-selection behavior exists in F1 Driver, NASCAR Driver and Tennis Player search. The candidate checks whether suggestions are open before processing a selection and retains the existing free-text submissions while the three clue searches are open.
