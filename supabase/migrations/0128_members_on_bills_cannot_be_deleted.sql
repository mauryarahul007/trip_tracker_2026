-- A member deleted while still on a bill leaves their share owed by nobody: balances stop adding up to zero and the
-- trip reads as settled while someone is still short. Archive such a member instead. Deleting a whole trip (or the
-- owner's account) still works: the trip row is already gone when its members cascade.
create or replace function public.block_delete_member_on_bills()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.trips t where t.id = old.trip_id)
     and exists (
       select 1 from public.expenses e
       where e.trip_id = old.trip_id
         and e.deleted_at is null
         and (
           e.paid_by = old.id
           or old.id = any (e.split_member_ids)
           or e.resolved_shares ? old.id::text
           or coalesce(e.paid_by_shares ? old.id::text, false)
         )
     )
  then
    raise exception 'This person is on expenses in this trip. Archive them instead.' using errcode = '23503';
  end if;
  return old;
end;
$$;

drop trigger if exists block_delete_member_on_bills on public.members;
create trigger block_delete_member_on_bills
  before delete on public.members
  for each row execute function public.block_delete_member_on_bills();
