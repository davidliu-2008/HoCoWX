create table public.city_pageviews (
  day date not null,
  city text not null check (char_length(city) between 1 and 100),
  region text not null check (region ~ '^[A-Z0-9-]{1,12}$'),
  country text not null check (country ~ '^[A-Z]{2}$'),
  pageviews bigint not null default 1,
  primary key (day, city, region, country)
);

alter table public.city_pageviews enable row level security;
revoke all on public.city_pageviews from public, anon, authenticated;
grant select, insert, update on public.city_pageviews to service_role;

create function public.count_city_pageview(visitor_city text, visitor_region text, visitor_country text)
returns void language sql security invoker set search_path = ''
as $$
  insert into public.city_pageviews as counts (day, city, region, country)
  values ((now() at time zone 'America/New_York')::date, visitor_city, visitor_region, visitor_country)
  on conflict (day, city, region, country)
  do update set pageviews = counts.pageviews + 1;
$$;

revoke all on function public.count_city_pageview(text, text, text) from public, anon, authenticated;
grant execute on function public.count_city_pageview(text, text, text) to service_role;
