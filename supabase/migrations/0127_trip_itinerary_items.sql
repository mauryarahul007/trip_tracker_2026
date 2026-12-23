-- Migration 0127: shared trip itinerary.
--
-- Stops lived only on the device that added them. One row per stop, so two
-- people adding at the same time do not overwrite each other. A stop is never
-- hard-deleted: deleted_at keeps the record, which is how "Refresh from
-- expenses" knows not to bring back a stop someone removed. Stops made from an
-- expense use the id 'x-<expense id>', so two people pressing Build end up with
-- one stop, not two.

create table if not exists public.trip_itinerary_items (
  id text primary key,
  trip_id uuid not null references public.trips (id) on delete cascade,
  date text not null,
  time text,
  title text not null,
  category text not null default 'activity',
  location text,
  notes text,
  completed boolean not null default false,
  cost_estimate numeric,
  linked_expense_id text,
  created_at bigint not null default 0,
  updated_at bigint not null default 0,
  deleted_at bigint
);

create index if not exists trip_itinerary_items_trip_idx on public.trip_itinerary_items (trip_id);

alter table public.trip_itinerary_items enable row level security;

drop policy if exists "participants can read itinerary" on public.trip_itinerary_items;
create policy "participants can read itinerary"
  on public.trip_itinerary_items for select
  to authenticated
  using (public.is_trip_participant(trip_id));

drop policy if exists "participants can add itinerary" on public.trip_itinerary_items;
create policy "participants can add itinerary"
  on public.trip_itinerary_items for insert
  to authenticated
  with check (public.is_trip_participant(trip_id));

drop policy if exists "participants can change itinerary" on public.trip_itinerary_items;
create policy "participants can change itinerary"
  on public.trip_itinerary_items for update
  to authenticated
  using (public.is_trip_participant(trip_id))
  with check (public.is_trip_participant(trip_id));

grant select, insert, update on public.trip_itinerary_items to authenticated;

-- Tell other open clients to refetch (same signal as expenses and members, 0109).
drop trigger if exists itinerary_touch_collab on public.trip_itinerary_items;
create trigger itinerary_touch_collab
  after insert or update or delete on public.trip_itinerary_items
  for each row execute function public.touch_trip_collab();

notify pgrst, 'reload schema';
