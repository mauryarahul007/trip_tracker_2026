-- Migration 0124: Per-type notification switches (FeatureFlagKey: enableNotificationTypePrefs).
-- Controls FCM push alerts per notification group (expenses, payments, members).
-- The in-app notifications row is still written either way; missing rows default to all true.

create table public.notification_type_prefs (
  user_id uuid primary key references auth.users(id) on delete cascade,
  expenses boolean not null default true,
  payments boolean not null default true,
  members boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.notification_type_prefs enable row level security;

create policy "owner can manage own notification type preferences"
  on public.notification_type_prefs for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

notify pgrst, 'reload schema';
