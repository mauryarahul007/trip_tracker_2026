export type NotificationTypeGroup = 'expenses' | 'payments' | 'members';

/**
 * Maps a push notification `type` to the user-configurable switch group in
 * `notification_type_prefs`, or `null` when that type always pushes (e.g.
 * `chat_message`, `trip_deleted`).
 */
export function notificationTypeGroup(type: string): NotificationTypeGroup | null {
  switch (type) {
    case 'expense_added':
    case 'expense_updated':
    case 'expense_deleted':
    case 'expense_restored':
      return 'expenses';
    case 'settlement_reminder':
    case 'settlement_confirmation_requested':
      return 'payments';
    case 'member_added':
    case 'member_added_notice':
    case 'member_joined':
      return 'members';
    default:
      return null;
  }
}
