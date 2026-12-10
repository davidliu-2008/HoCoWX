-- Run in the private Supabase SQL Editor.
-- Covers today and the preceding 29 Eastern calendar days.
with totals as (
  select city, region, country,
    sum(pageviews) filter (
      where day >= (now() at time zone 'America/New_York')::date - 6
    ) as views_7_days,
    sum(pageviews) as views_30_days
  from public.city_pageviews
  where day >= (now() at time zone 'America/New_York')::date - 29
  group by city, region, country
)
select city, region, country, coalesce(views_7_days, 0) as views_7_days, views_30_days
from totals
order by views_30_days desc, city, region, country
limit 50;
