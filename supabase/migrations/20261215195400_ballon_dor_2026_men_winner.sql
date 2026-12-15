-- The 2026 Men's Ballon d'Or was awarded to Harry Kane on October 26.
-- https://www.uefa.com/uefachampionsleague/news/02aa-21ec47378e70-b29defb43769-1000--harry-kane-wins-2026-mens-ballon-dor/
-- https://www.englandfootball.com/articles/2026/Oct/26/england-ballon-d-or-2026-winners-20262610
INSERT INTO public.ballon_dor (year, rank, player_name, nationality, club, award_type)
SELECT 2026, 1, 'Harry Kane', 'England', 'Bayern Munich', 'Men'
WHERE NOT EXISTS (
  SELECT 1 FROM public.ballon_dor
  WHERE year = 2026 AND rank = 1 AND award_type = 'Men'
);
