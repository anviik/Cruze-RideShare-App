-- ============================================================
-- Cruze – Migration 002: Payments, Ratings, Price per seat
-- Run this in Supabase SQL Editor after 001_initial.sql
-- ============================================================

-- ── Add price_per_seat to trips ───────────────────────────
alter table trips
  add column if not exists price_per_seat numeric(10,2) default 0 check (price_per_seat >= 0);

-- ── payments table ────────────────────────────────────────
create table if not exists payments (
  id                    uuid primary key default uuid_generate_v4(),
  rider_id              uuid references profiles(id) on delete cascade not null,
  trip_id               uuid references trips(id) on delete cascade not null,
  request_id            uuid references ride_requests(id) on delete cascade,
  stripe_payment_intent text not null,
  amount_cents          integer not null check (amount_cents >= 0),
  currency              text not null default 'usd',
  status                text not null default 'pending'
                          check (status in ('pending', 'succeeded', 'failed', 'refunded')),
  created_at            timestamptz default now(),
  updated_at            timestamptz default now(),
  unique (stripe_payment_intent)
);

create index if not exists payments_rider_id_idx   on payments (rider_id);
create index if not exists payments_trip_id_idx    on payments (trip_id);
create index if not exists payments_request_id_idx on payments (request_id);
create index if not exists payments_status_idx     on payments (status);

alter table payments enable row level security;

-- Riders can see their own payments; drivers can see payments on their trips
create policy "payments: rider read own"
  on payments for select
  using (
    rider_id in (select id from profiles where profiles.user_id = auth.uid())
    or
    trip_id in (
      select trips.id from trips
      join profiles on profiles.id = trips.driver_id
      where profiles.user_id = auth.uid()
    )
  );

-- Only service role (backend) inserts/updates payments
create policy "payments: service insert"
  on payments for insert
  with check (rider_id in (select id from profiles where profiles.user_id = auth.uid()));

-- ── ratings table ─────────────────────────────────────────
create table if not exists ratings (
  id          uuid primary key default uuid_generate_v4(),
  trip_id     uuid references trips(id) on delete cascade not null,
  rater_id    uuid references profiles(id) on delete cascade not null,
  rated_id    uuid references profiles(id) on delete cascade not null,
  stars       integer not null check (stars >= 1 and stars <= 5),
  comment     text,
  created_at  timestamptz default now(),
  unique (trip_id, rater_id)
);

create index if not exists ratings_rated_id_idx  on ratings (rated_id);
create index if not exists ratings_trip_id_idx   on ratings (trip_id);

alter table ratings enable row level security;

-- Anyone authenticated can read ratings (for showing driver avg rating)
create policy "ratings: authenticated read"
  on ratings for select
  using (auth.role() = 'authenticated');

-- Only the rater can insert
create policy "ratings: insert own"
  on ratings for insert
  with check (rater_id in (select id from profiles where profiles.user_id = auth.uid()));

-- ── avg_rating on profiles ────────────────────────────────
alter table profiles
  add column if not exists avg_rating numeric(3,2) default null;

-- ── Function: update driver avg_rating after new rating ──
create or replace function update_driver_avg_rating()
returns trigger
language plpgsql
security definer
as $$
begin
  update profiles
  set avg_rating = (
    select round(avg(stars)::numeric, 2)
    from ratings
    where rated_id = new.rated_id
  )
  where id = new.rated_id;
  return new;
end;
$$;

drop trigger if exists on_rating_inserted on ratings;
create trigger on_rating_inserted
  after insert on ratings
  for each row execute function update_driver_avg_rating();

-- ── Auto-update payments.updated_at ──────────────────────
create trigger set_payments_updated_at
  before update on payments
  for each row execute function update_updated_at_column();
