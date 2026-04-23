-- ============================================================
-- Cruze – Initial Database Migration
-- Run this in Supabase SQL Editor (or via supabase db push)
-- ============================================================

-- Enable required extensions
create extension if not exists "uuid-ossp";

-- ============================================================
-- CLEANUP (drop existing objects so this script is re-runnable)
-- Tables dropped with CASCADE automatically removes policies/triggers on them
-- ============================================================

drop table if exists notifications  cascade;
drop table if exists ride_requests  cascade;
drop table if exists trips          cascade;
drop table if exists profiles       cascade;

drop trigger if exists on_auth_user_created on auth.users;

drop function if exists accept_ride_request(uuid);
drop function if exists update_updated_at_column();
drop function if exists handle_new_user();

-- ============================================================
-- TABLES
-- ============================================================

-- profiles: one row per auth user
create table if not exists profiles (
  id           uuid primary key default uuid_generate_v4(),
  user_id      uuid references auth.users(id) on delete cascade unique not null,
  full_name    text,
  phone        text,
  role         text check (role in ('rider', 'driver')),
  avatar_url   text,
  created_at   timestamptz default now()
);

-- trips: posted by drivers
create table if not exists trips (
  id               uuid primary key default uuid_generate_v4(),
  driver_id        uuid references profiles(id) on delete cascade not null,
  from_address     text not null,
  from_lat         double precision not null,
  from_lng         double precision not null,
  to_address       text not null,
  to_lat           double precision not null,
  to_lng           double precision not null,
  depart_time      timestamptz not null,
  seats_total      integer not null check (seats_total > 0),
  seats_available  integer not null check (seats_available >= 0),
  notes            text,
  status           text default 'open' check (status in ('open', 'closed', 'cancelled')),
  distance_miles   double precision,
  duration_minutes integer,
  created_at       timestamptz default now(),

  -- seats_available must not exceed seats_total
  constraint seats_available_lte_total check (seats_available <= seats_total)
);

-- ride_requests: a rider requesting a seat on a trip
create table if not exists ride_requests (
  id         uuid primary key default uuid_generate_v4(),
  trip_id    uuid references trips(id) on delete cascade not null,
  rider_id   uuid references profiles(id) on delete cascade not null,
  status     text default 'pending' check (status in ('pending', 'accepted', 'denied', 'cancelled')),
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (trip_id, rider_id)
);

-- notifications: in-app notification feed
create table if not exists notifications (
  id         uuid primary key default uuid_generate_v4(),
  user_id    uuid references profiles(id) on delete cascade not null,
  type       text not null,
  message    text not null,
  read       boolean default false,
  metadata   jsonb,
  created_at timestamptz default now()
);

-- ============================================================
-- INDEXES
-- ============================================================

-- trips
create index if not exists trips_driver_id_idx       on trips (driver_id);
create index if not exists trips_depart_time_idx     on trips (depart_time);
create index if not exists trips_status_idx          on trips (status);
create index if not exists trips_coords_idx          on trips (from_lat, from_lng);
create index if not exists trips_to_coords_idx       on trips (to_lat, to_lng);

-- ride_requests
create index if not exists rr_trip_id_idx            on ride_requests (trip_id);
create index if not exists rr_rider_id_idx           on ride_requests (rider_id);
create index if not exists rr_status_idx             on ride_requests (status);

-- notifications
create index if not exists notif_user_id_idx         on notifications (user_id);
create index if not exists notif_read_idx            on notifications (user_id, read);
create index if not exists notif_created_idx         on notifications (created_at desc);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

alter table profiles      enable row level security;
alter table trips         enable row level security;
alter table ride_requests enable row level security;
alter table notifications enable row level security;

-- ---- profiles policies ----
-- Anyone authenticated can read profiles (needed to show driver/rider names)
create policy "profiles: authenticated read"
  on profiles for select
  using (auth.role() = 'authenticated');

-- Users can only insert their own profile row
create policy "profiles: insert own"
  on profiles for insert
  with check (auth.uid() = user_id);

-- Users can only update their own profile
create policy "profiles: update own"
  on profiles for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---- trips policies ----
-- Any authenticated user can read open trips
create policy "trips: authenticated read"
  on trips for select
  using (auth.role() = 'authenticated');

-- Only drivers can create trips (checked via profiles.role)
create policy "trips: drivers insert"
  on trips for insert
  with check (
    driver_id in (
      select id from profiles
      where profiles.user_id = auth.uid()
        and profiles.role = 'driver'
    )
  );

-- Only the trip owner (driver) can update their trip
create policy "trips: driver update own"
  on trips for update
  using (
    driver_id in (
      select id from profiles
      where profiles.user_id = auth.uid()
    )
  );

-- ---- ride_requests policies ----
-- Riders can see their own requests; drivers can see requests on their trips
create policy "ride_requests: rider or driver read"
  on ride_requests for select
  using (
    rider_id in (
      select id from profiles where profiles.user_id = auth.uid()
    )
    or
    trip_id in (
      select trips.id from trips
      join profiles on profiles.id = trips.driver_id
      where profiles.user_id = auth.uid()
    )
  );

-- Riders can insert a request (on open trips, not their own trip)
create policy "ride_requests: rider insert"
  on ride_requests for insert
  with check (
    rider_id in (
      select id from profiles
      where profiles.user_id = auth.uid()
        and profiles.role = 'rider'
    )
    and
    trip_id in (
      select id from trips
      where trips.status = 'open'
        and trips.seats_available > 0
    )
    and
    trip_id not in (
      select trips.id from trips
      join profiles on profiles.id = trips.driver_id
      where profiles.user_id = auth.uid()
    )
  );

-- Riders can cancel (update) their own requests; drivers can accept/deny
create policy "ride_requests: rider or driver update"
  on ride_requests for update
  using (
    rider_id in (
      select id from profiles where profiles.user_id = auth.uid()
    )
    or
    trip_id in (
      select trips.id from trips
      join profiles on profiles.id = trips.driver_id
      where profiles.user_id = auth.uid()
    )
  );

-- ---- notifications policies ----
-- Users read only their own notifications
create policy "notifications: read own"
  on notifications for select
  using (
    user_id in (
      select id from profiles where profiles.user_id = auth.uid()
    )
  );

-- Backend (service role) inserts notifications on behalf of users — handled via service key
-- But allow users to mark their own as read
create policy "notifications: update own"
  on notifications for update
  using (
    user_id in (
      select id from profiles where profiles.user_id = auth.uid()
    )
  );

-- ============================================================
-- TRIGGER: auto-create profile on signup
-- ============================================================

create or replace function handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (user_id, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'avatar_url', '')
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- ============================================================
-- TRIGGER: auto-update ride_requests.updated_at
-- ============================================================

create or replace function update_updated_at_column()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_ride_requests_updated_at
  before update on ride_requests
  for each row execute function update_updated_at_column();

-- ============================================================
-- FUNCTION: accept_ride_request (concurrency-safe)
-- Uses advisory lock + conditional update in a single transaction
-- Returns the updated ride_request row
-- ============================================================

create or replace function accept_ride_request(request_id uuid)
returns ride_requests
language plpgsql
security definer
as $$
declare
  v_request  ride_requests;
  v_trip     trips;
begin
  -- Lock the specific request row to prevent concurrent accepts
  select * into v_request
  from ride_requests
  where id = request_id
  for update;

  if not found then
    raise exception 'Request not found' using errcode = 'P0002';
  end if;

  if v_request.status != 'pending' then
    raise exception 'Request is no longer pending (status: %)', v_request.status
      using errcode = 'P0001';
  end if;

  -- Lock and read the trip
  select * into v_trip
  from trips
  where id = v_request.trip_id
  for update;

  if v_trip.status != 'open' then
    raise exception 'Trip is not open (status: %)', v_trip.status
      using errcode = 'P0001';
  end if;

  if v_trip.seats_available <= 0 then
    raise exception 'No seats available on this trip'
      using errcode = 'P0001';
  end if;

  -- Accept the request
  update ride_requests
  set status = 'accepted', updated_at = now()
  where id = request_id
  returning * into v_request;

  -- Decrement seats; close trip if no seats remain
  update trips
  set
    seats_available = seats_available - 1,
    status = case when seats_available - 1 <= 0 then 'closed' else status end
  where id = v_trip.id;

  return v_request;
end;
$$;
