/** Project a replay onto the fields present when the frozen match hashes were recorded. */
export function tycoonMatchBaseline(result) {
  const { lastCompletedLeague, completedLeagueHistory, ...state } = result.state;
  if (state.league) {
    const { results, ...league } = state.league;
    state.league = league;
  }
  return { ...result, state };
}
