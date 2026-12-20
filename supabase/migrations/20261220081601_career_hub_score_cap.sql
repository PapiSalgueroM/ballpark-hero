-- A circuit season scores the share of rivals beaten. World Cup Years scores
-- the share of available match points. Both use a rounded percentage.
insert into public.game_score_caps (game, max_score, note)
values ('career-hub', 100, 'Completed circuit season or historical international campaign, maximum 100')
on conflict (game) do nothing;
