import { describe, it, expect } from 'vitest';
import { notificationTypeGroup } from '../../supabase/functions/send-push/groups';

describe('notificationTypeGroup', () => {
  it('maps expense types to expenses', () => {
    expect(notificationTypeGroup('expense_added')).toBe('expenses');
    expect(notificationTypeGroup('expense_updated')).toBe('expenses');
    expect(notificationTypeGroup('expense_deleted')).toBe('expenses');
    expect(notificationTypeGroup('expense_restored')).toBe('expenses');
  });

  it('maps payment/settlement types to payments', () => {
    expect(notificationTypeGroup('settlement_reminder')).toBe('payments');
    expect(notificationTypeGroup('settlement_confirmation_requested')).toBe('payments');
  });

  it('maps member types to members', () => {
    expect(notificationTypeGroup('member_added')).toBe('members');
    expect(notificationTypeGroup('member_added_notice')).toBe('members');
    expect(notificationTypeGroup('member_joined')).toBe('members');
  });

  it('returns null for chat_message, trip_deleted, and unknown types so they always push', () => {
    expect(notificationTypeGroup('chat_message')).toBeNull();
    expect(notificationTypeGroup('trip_deleted')).toBeNull();
    expect(notificationTypeGroup('unknown_event')).toBeNull();
  });
});
