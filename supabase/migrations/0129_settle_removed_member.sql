-- A deleted person can still be on old bills. Whoever is settling with them may put them back (archived, as
-- "Former member") and record who covers the balance, in one step. Needed because only the owner may add
-- members, and a non-owner may only insert entries they are part of. Old bills are not edited.
-- p_entries: [{"from": uuid, "to": uuid, "amount": number, "title": text}]; each has the removed person on one side.
create or replace function public.settle_removed_member(
  p_trip_id uuid, p_member_id uuid, p_date date, p_entries jsonb
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_trip public.trips%rowtype;
  v_limit numeric;
  v_total numeric := 0;
  v_from uuid;
  v_to uuid;
  v_amount numeric;
  v_entry jsonb;
begin
  if auth.uid() is null or not public.is_trip_participant(p_trip_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v_trip from public.trips where id = p_trip_id for update;
  if v_trip.id is null or v_trip.frozen or v_trip.closed then
    raise exception 'this trip cannot be changed';
  end if;
  if not public.is_trip_admin(p_trip_id)
     and coalesce(v_trip.member_roles ->> (public.my_member_id(p_trip_id))::text, 'contributor') = 'viewer' then
    raise exception 'viewers cannot record payments' using errcode = '42501';
  end if;
  if exists (select 1 from public.members where id = p_member_id) then
    raise exception 'this person is not removed';
  end if;

  -- What they paid plus what was split to them: a balance can never be larger than this.
  select sum(
           coalesce((e.resolved_shares ->> p_member_id::text)::numeric, 0)
           + coalesce((e.paid_by_shares ->> p_member_id::text)::numeric,
                      case when e.paid_by = p_member_id then e.amount else 0 end))
    into v_limit
    from public.expenses e
   where e.trip_id = p_trip_id and e.deleted_at is null
     and (e.paid_by = p_member_id or p_member_id = any (e.split_member_ids)
          or coalesce(e.resolved_shares ? p_member_id::text, false)
          or coalesce(e.paid_by_shares ? p_member_id::text, false));
  if coalesce(v_limit, 0) <= 0 then
    raise exception 'this person is not on any bill of this trip';
  end if;

  insert into public.members (id, trip_id, name, archived) values (p_member_id, p_trip_id, 'Former member', true);

  for v_entry in select * from jsonb_array_elements(p_entries) loop
    v_from := (v_entry ->> 'from')::uuid;
    v_to := (v_entry ->> 'to')::uuid;
    v_amount := round((v_entry ->> 'amount')::numeric, 2);
    v_total := v_total + v_amount;
    if v_amount is null or v_amount <= 0 or v_from = v_to
       or (v_from <> p_member_id and v_to <> p_member_id)
       or not exists (select 1 from public.members where id = v_from and trip_id = p_trip_id)
       or not exists (select 1 from public.members where id = v_to and trip_id = p_trip_id) then
      raise exception 'invalid entry';
    end if;
    insert into public.expenses (
      trip_id, title, amount, currency, category, date, paid_by, split_mode, split_member_ids, split_config,
      resolved_shares, is_settlement, created_by_user_id
    ) values (
      p_trip_id, left(v_entry ->> 'title', 200), v_amount, v_trip.base_currency, 'cat-misc', p_date, v_from, 'exact',
      array[v_to], jsonb_build_object(v_to::text, v_amount), jsonb_build_object(v_to::text, v_amount), true, auth.uid()
    );
  end loop;

  if v_total <= 0 or v_total > v_limit + 0.01 then
    raise exception 'amount is more than this person is on the bills for';
  end if;
end;
$$;

revoke all on function public.settle_removed_member(uuid, uuid, date, jsonb) from public, anon;
grant execute on function public.settle_removed_member(uuid, uuid, date, jsonb) to authenticated;
