-- ============================================================================
-- Migration 0130: one request for the home screen, and an incremental chat read
--
-- Purpose:
--   1. `get_home_changes(p_cursors)`: everything the trips home needs, for every
--      trip the caller owns or belongs to, in one round trip. Before this the
--      phone asked for the trip ids and then called `get_trip_changes` once per
--      trip. The per-trip payload is the same as `get_trip_changes`, plus
--      `recycled`: the full rows behind that payload's expense tombstones, so
--      the recycle bin needs no request of its own.
--   2. `trip_messages.updated_at`, kept by a trigger, so a client can ask for
--      only the messages that are new or were edited, deleted, reacted to,
--      voted on or pinned since it last looked.
--
-- Superadmins: `trips` RLS lets a superadmin read every trip. This function
-- returns only their own, so a superadmin's phone does not download everyone's.
--
-- Backwards Compatibility:
--   100% additive. `get_trip_changes` is unchanged and older app builds keep
--   using it. Newer builds fall back to it when this migration is missing.
--
-- Rollback SQL:
--   drop function if exists public.get_home_changes(jsonb);
--   drop trigger if exists set_trip_messages_updated_at on public.trip_messages;
--   drop index if exists public.trip_messages_trip_updated_at_idx;
--   alter table public.trip_messages drop column if exists updated_at;
--   drop index if exists public.members_linked_user_idx;
-- ============================================================================

-- "Which trips am I in" had no index that starts with the user.
create index if not exists members_linked_user_idx
  on public.members (linked_user_id)
  where linked_user_id is not null;

-- p_cursors: {"<trip id>": "<timestamptz>"}. A trip without a cursor is
-- returned in full.
create or replace function public.get_home_changes(p_cursors jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_cursors jsonb := coalesce(p_cursors, '{}'::jsonb);
  v_since timestamptz;
  v_trip_id uuid;
  v_payload jsonb;
  v_recycled jsonb;
  v_trips jsonb := '[]'::jsonb;
begin
  if v_uid is null then
    raise exception 'unauthenticated';
  end if;

  -- Same answer a suspended user gets from RLS: no trips.
  if public.is_banned() then
    return jsonb_build_object('trips', v_trips);
  end if;

  for v_trip_id in
    select t.id from public.trips t where t.owner_id = v_uid
    union
    select m.trip_id from public.members m where m.linked_user_id = v_uid
  loop
    v_since := coalesce((v_cursors ->> v_trip_id::text)::timestamptz, '-infinity'::timestamptz);
    v_payload := public.get_trip_changes(v_trip_id, v_since);

    select jsonb_agg(to_jsonb(e)) into v_recycled
    from public.expenses e
    where e.trip_id = v_trip_id
      and e.deleted_at is not null
      and e.deleted_at > v_since;

    v_trips := v_trips || jsonb_build_array(
      v_payload || jsonb_build_object('trip_id', v_trip_id, 'recycled', coalesce(v_recycled, '[]'::jsonb))
    );
  end loop;

  return jsonb_build_object('trips', v_trips);
end;
$$;

revoke execute on function public.get_home_changes(jsonb) from public, anon;
grant execute on function public.get_home_changes(jsonb) to authenticated;

-- Chat rows had no "last changed" time: edits set edited_at, deletes set
-- deleted_at, and reactions, votes and pins set nothing.
alter table public.trip_messages
  add column if not exists updated_at timestamptz not null default now();

drop trigger if exists set_trip_messages_updated_at on public.trip_messages;
create trigger set_trip_messages_updated_at
  before update on public.trip_messages
  for each row execute function public.set_updated_at_column();

create index if not exists trip_messages_trip_updated_at_idx
  on public.trip_messages (trip_id, updated_at);

notify pgrst, 'reload schema';
