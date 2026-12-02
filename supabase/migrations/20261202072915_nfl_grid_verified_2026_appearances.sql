-- Two scoped regular season appearances after the base roster window.
-- https://www.steelers.com/team/players-roster/rico-dowdle/career
-- https://static.clubs.nfl.com/image/upload/steelers/bqfc6j2bqdwiiozr9rru#page=3
-- https://www.chargers.com/team/players-roster/dalvin-tomlinson/career
-- https://www.nfl.com/players/dalvin-tomlinson/stats/career
do $migration$
declare
  correction record;
  player public.nfl_grid_players%rowtype;
begin
  for correction in
    select * from (values
      ('00-0033546', 'Dalvin Tomlinson', 'dalvin tomlinson', 2017, 'DL', 'Alabama',
        2017, 2, 55, false, 0, array['ARI','CLE','MIN','NYG'], array['ARI','CLE','LAC','MIN','NYG']),
      ('00-0036139', 'Rico Dowdle', 'rico dowdle', 2020, 'RB', 'South Carolina',
        null::integer, null::integer, null::integer, true, 1, array['CAR','DAL'], array['CAR','DAL','PIT'])
    ) as expected(gsis_id, player_name, player_norm, first_year, position_code, college_name,
                  draft_year, draft_round, draft_pick, is_undrafted, rush_seasons, old_teams, new_teams)
    order by gsis_id
  loop
    select * into strict player from public.nfl_grid_players
    where id = correction.gsis_id for update;

    if (player.name, player.display_name, player.name_norm, player.first_season, player.pos,
        player.college, player.draft_year, player.draft_round, player.draft_pick, player.undrafted,
        player.pass4k, player.rush1k, player.rec1k, player.sb_wins, player.dup)
      is distinct from (correction.player_name, correction.player_name, correction.player_norm,
        correction.first_year, array[correction.position_code], correction.college_name,
        correction.draft_year, correction.draft_round, correction.draft_pick, correction.is_undrafted,
        0, correction.rush_seasons, 0, 0, false) then
      raise exception 'Unexpected NFL Grid identity or facts for %', correction.gsis_id;
    end if;

    if (player.teams, player.last_season) is not distinct from (correction.new_teams, 2026) then
      continue;
    end if;
    if (player.teams, player.last_season) is distinct from (correction.old_teams, 2025) then
      raise exception 'Unexpected NFL Grid teams or span for %', correction.gsis_id;
    end if;

    update public.nfl_grid_players
    set teams = correction.new_teams, last_season = 2026
    where id = correction.gsis_id returning * into strict player;
    if (player.teams, player.last_season) is distinct from (correction.new_teams, 2026) then
      raise exception 'NFL Grid correction postcondition failed for %', correction.gsis_id;
    end if;
  end loop;
end
$migration$;
