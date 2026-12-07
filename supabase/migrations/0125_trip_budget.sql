-- Shared trip budget (BUG: budget was kept only on the device and lost on reinstall / cleared browser data).
-- One budget per trip, in the trip's base currency. Null = no budget.
alter table public.trips
  add column if not exists budget numeric(14, 2);

alter table public.trips drop constraint if exists trips_budget_positive;
alter table public.trips
  add constraint trips_budget_positive check (budget is null or budget > 0);

-- A direct trips UPDATE is admin-only (policy "only admin can update trip"), so members set the budget through this
-- function, like set_trip_collab_field (0109). Null or <= 0 clears it.
create or replace function public.set_trip_budget(p_trip_id uuid, p_budget numeric)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_trip_participant(p_trip_id) then
    raise exception 'not a participant of this trip';
  end if;
  if p_budget is not null and p_budget > 999999999999 then
    raise exception 'budget is too large';
  end if;
  update public.trips
     set budget = case when p_budget is null or p_budget <= 0 then null else round(p_budget, 2) end,
         updated_at = now()
   where id = p_trip_id;
end;
$$;

revoke all on function public.set_trip_budget(uuid, numeric) from public, anon;
grant execute on function public.set_trip_budget(uuid, numeric) to authenticated;

notify pgrst, 'reload schema';
