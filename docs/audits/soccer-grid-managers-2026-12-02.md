# Soccer Grid manager clues

The validator recognizes a senior first-team appearance under the named manager. A shared club and overlapping dates alone do not establish an appearance.

| Player | Reviewed clues | Evidence |
| --- | --- | --- |
| Phil Foden | Pep Guardiola and English | Manchester City identifies Foden as English and records a start in Guardiola's side against Shakhtar. UEFA also records his English nationality and senior debut for Guardiola's City. [Manchester City](https://www.mancity.com/news/first-team/first-team-news/2017/december/phil-foden-man-city-sets-new-champions-league-record), [UEFA](https://www.uefa.com/uefayouthleague/news/0252-0cda39b6d931-0ef5d9c275fa-1000--uefa-com-wonderkid-meet-the-stockport-iniesta/) |
| Jude Bellingham | Carlo Ancelotti and English | Real Madrid identifies Bellingham as English and records his debut under Ancelotti. UEFA lists both in the starting team and coaching staff for the 2024 Champions League final. [Real Madrid](https://www.realmadrid.com/en-US/news/football/first-team/latest-news/jude-bellingham-makes-his-debut), [UEFA final team sheet](https://www.uefa.com/newsfiles/UCL/2024/2039970_LU.pdf) |
| Antoine Griezmann | Diego Simeone and French | Atlético identifies Griezmann as French. UEFA records him scoring against Chelsea under Simeone, and Chelsea lists both in its match record. [Atlético](https://en.atleticodemadrid.com/noticias/griezmann-is-the-uel-final-man-of-the-match-2), [UEFA](https://www.uefa.com/uefachampionsleague/match/2021615--atleti-vs-chelsea/), [Chelsea](https://www.chelseafc.com/en/news/article/atletico-madrid-vs-chelsea---the-stats) |

Only the reviewed full name and both listed clues earn an immediate match. Other combinations go through the regular records and provider checks. A provider refusal about an unverified coaching relationship leaves the guess available. Confirmed mismatches on the other clue can still rule a player out.

Run `node scripts/simSoccerGridManagers.mjs` for both clue orders, old and new cache behavior, provider failures and a deliberately disabled manager parser. With the historical Git object available, `node scripts/simSoccerGridManagers.mjs --v27` replays the predecessor against its verified source digest. Both runs use local records and simulated provider replies.
