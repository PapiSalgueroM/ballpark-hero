insert into public.game_score_caps (game, max_score, note)
values ('f1-bingo', 100, '100 for a line, otherwise 10 per matched driver')
on conflict (game) do nothing;
