begin;

create table public.weekly_reviews (
  user_id uuid not null references auth.users(id) on delete cascade,
  week_start date not null check (isfinite(week_start) and extract(isodow from week_start) = 1),
  went_well text not null default '' check (char_length(went_well) <= 2000),
  got_in_the_way text not null default '' check (char_length(got_in_the_way) <= 2000),
  change_next_week text not null default '' check (char_length(change_next_week) <= 2000),
  primary key (user_id, week_start),
  constraint weekly_reviews_has_answer check (
    (went_well || got_in_the_way || change_next_week) ~ '[^[:space:]]'
  )
);

alter table public.weekly_reviews enable row level security;
revoke all on public.weekly_reviews from public, anon, authenticated;
grant select, insert, update on public.weekly_reviews to authenticated;

create policy "Owners read their weekly reviews"
  on public.weekly_reviews for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Owners add their weekly reviews"
  on public.weekly_reviews for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "Owners update their weekly reviews"
  on public.weekly_reviews for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

commit;
