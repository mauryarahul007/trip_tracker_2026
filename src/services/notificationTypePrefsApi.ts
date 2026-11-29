import { supabase } from './supabaseClient';

export type NotificationTypePrefs = {
  expenses: boolean;
  payments: boolean;
  members: boolean;
};

const DEFAULTS: NotificationTypePrefs = {
  expenses: true,
  payments: true,
  members: true,
};

export async function getNotificationTypePrefs(userId: string): Promise<NotificationTypePrefs> {
  const { data, error } = await supabase
    .from('notification_type_prefs')
    .select('expenses, payments, members')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return { ...DEFAULTS };
  return {
    expenses: data.expenses ?? true,
    payments: data.payments ?? true,
    members: data.members ?? true,
  };
}

export async function setNotificationTypePrefs(
  userId: string,
  prefs: NotificationTypePrefs,
): Promise<void> {
  const { error } = await supabase.from('notification_type_prefs').upsert(
    {
      user_id: userId,
      expenses: prefs.expenses,
      payments: prefs.payments,
      members: prefs.members,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  );
  if (error) throw error;
}
