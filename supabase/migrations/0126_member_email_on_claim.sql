-- ============================================================================
-- Migration 0126: fill members.email when a member is linked to an account
--
-- Names are added without an email. Until now joining (claim_trip_member or
-- join_trip_with_name) set linked_user_id only, so the email stayed empty.
-- An email already on the member is never overwritten. Guest placeholder
-- addresses (0120) are skipped.
-- ============================================================================

create or replace function public.fill_member_email_from_profile()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.linked_user_id is not null and coalesce(btrim(new.email), '') = '' then
    select lower(p.email) into new.email
    from public.profiles p
    where p.id = new.linked_user_id
      and p.email not like '%@guest.local';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_fill_member_email on public.members;
create trigger trg_fill_member_email
before insert or update of linked_user_id on public.members
for each row
execute function public.fill_member_email_from_profile();

-- A guest who later signs in with Google gets a real address on their profile.
create or replace function public.fill_member_emails_for_profile()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.email is not null and new.email not like '%@guest.local' then
    update public.members
    set email = lower(new.email), updated_at = now()
    where linked_user_id = new.id
      and coalesce(btrim(email), '') = '';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_fill_member_emails_for_profile on public.profiles;
create trigger trg_fill_member_emails_for_profile
after update of email on public.profiles
for each row
execute function public.fill_member_emails_for_profile();

-- Members who already joined without an email.
update public.members m
set email = lower(p.email), updated_at = now()
from public.profiles p
where p.id = m.linked_user_id
  and coalesce(btrim(m.email), '') = ''
  and p.email not like '%@guest.local';
