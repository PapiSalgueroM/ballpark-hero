-- Run before preparing a scale correction. All outputs are aggregates.
-- These checks cannot identify the moment the published client changed.
select game, max_score from public.game_score_caps
where game in ('soccer-career', 'player-bingo', 'rarity-round', 'career-hub')
order by game;

-- Multiples of 50 at or below 100 can belong to either version.
-- This window brackets Release D. It does not define a migration timestamp.
select date_trunc('hour', created_at at time zone 'UTC') as utc_hour,
       count(*) filter (where score > 100) as above_new_max,
       count(*) filter (where score % 50 <> 0) as outside_old_increments,
       count(*) filter (where score in (50, 100)) as ambiguous
from public.game_completions
where game = 'soccer-career' and score > 0
  and created_at >= timestamptz '2026-09-22 00:00:00+00'
  and created_at < timestamptz '2026-09-24 00:00:00+00'
group by 1 order by 1;

-- Read-only summary matching the part 1 guard in 20260919_round_644_scores_shown.sql.
-- A nonzero mismatch count means the account adjustment requires a new model.
with relevant as (
  select distinct user_id from public.user_game_scores where game_type = 'soccer-career'
), previous_days as (
  select s.user_id, s.game_type, s.puzzle_date, least(max(s.score), d.max_score) as best
  from public.user_game_scores s
  join relevant r on r.user_id = s.user_id
  join public.game_denominators d on d.game = s.game_type
  where s.created_at < timestamptz '2026-09-19 06:20:00+00'
  group by s.user_id, s.game_type, s.puzzle_date, d.max_score
), previous as (
  select user_id, sum(best) as points from previous_days group by user_id
), following as (
  select s.user_id, sum(s.score) as points
  from public.user_game_scores s
  join relevant r on r.user_id = s.user_id
  where s.created_at >= timestamptz '2026-09-19 06:20:00+00'
  group by s.user_id
)
select count(*) as accounts,
       count(*) filter (where u.total_points is distinct from coalesce(p.points, 0) + coalesce(f.points, 0)) as mismatches
from public.user_scores u
join relevant r on r.user_id = u.user_id
left join previous p on p.user_id = u.user_id
left join following f on f.user_id = u.user_id;
