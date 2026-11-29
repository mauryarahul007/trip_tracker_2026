import { IconBell, IconClipboardList } from '../Icons';
import { SettingsCell } from '../common/SettingsCell';
import { SettingsToggleRow } from '../common/SettingsSwitch';
import type { QuietHoursPreference } from '../../services/quietHoursApi';
import type { NotificationTypePrefs } from '../../services/notificationTypePrefsApi';
import { SettingsSubscreenFrame } from './SettingsNavHeader';

type Props = {
  parentTitle: string;
  onBack: () => void;
  unreadCount: number;
  onOpenInbox: () => void;
  showMute: boolean;
  muted: boolean;
  onToggleMute: (next: boolean) => void;
  showDigest: boolean;
  digestOn: boolean;
  onToggleDigest: (next: boolean) => void;
  showQuiet: boolean;
  quiet: QuietHoursPreference;
  quietBusy: boolean;
  onToggleQuiet: (enabled: boolean) => void;
  onQuietStart: (value: string) => void;
  onQuietEnd: (value: string) => void;
  showPassReminders: boolean;
  passRemindersOn: boolean;
  onTogglePassReminders: (next: boolean) => void;
  showTypePrefs?: boolean;
  typePrefsSignedIn?: boolean;
  typePrefs?: NotificationTypePrefs;
  onToggleTypePref?: (key: keyof NotificationTypePrefs, next: boolean) => void;
};

export function SettingsNotificationsScreen({
  parentTitle,
  onBack,
  unreadCount,
  onOpenInbox,
  showMute,
  muted,
  onToggleMute,
  showDigest,
  digestOn,
  onToggleDigest,
  showQuiet,
  quiet,
  quietBusy,
  onToggleQuiet,
  onQuietStart,
  onQuietEnd,
  showPassReminders,
  passRemindersOn,
  onTogglePassReminders,
  showTypePrefs = false,
  typePrefsSignedIn = false,
  typePrefs = { expenses: true, payments: true, members: true },
  onToggleTypePref,
}: Props) {
  return (
    <SettingsSubscreenFrame
      parentTitle={parentTitle}
      onBack={onBack}
      title="Notifications"
      subtitle="Inbox, quiet hours, and reminders."
    >
      {showTypePrefs && (
        <div className="settings-group">
          <h3 className="settings-group-title">Alert types</h3>
          <div className="settings-group-card" data-testid="notif-types-section">
            {typePrefsSignedIn && (
              <>
                <div data-testid="notif-type-expenses">
                  <SettingsToggleRow
                    icon={<IconClipboardList size={18} />}
                    title="New expenses"
                    subtitle="Asha added dinner, you owe ₹1,250"
                    checked={typePrefs.expenses}
                    onChange={(v) => onToggleTypePref?.('expenses', v)}
                    label="New expenses"
                  />
                </div>
                <div data-testid="notif-type-payments">
                  <SettingsToggleRow
                    icon={<IconClipboardList size={18} />}
                    title="Payments"
                    subtitle="When someone pays or asks"
                    checked={typePrefs.payments}
                    onChange={(v) => onToggleTypePref?.('payments', v)}
                    label="Payments"
                  />
                </div>
                <div data-testid="notif-type-members">
                  <SettingsToggleRow
                    icon={<IconBell size={18} />}
                    title="Members"
                    subtitle="Joins and leaves"
                    checked={typePrefs.members}
                    onChange={(v) => onToggleTypePref?.('members', v)}
                    label="Members"
                  />
                </div>
              </>
            )}
            {showPassReminders && (
              <div data-testid="notif-type-pass-reminders">
                <SettingsToggleRow
                  icon={<IconClipboardList size={18} />}
                  title="Pass reminders"
                  subtitle="3 hours before"
                  checked={passRemindersOn}
                  onChange={onTogglePassReminders}
                  label="Pass reminders"
                />
              </div>
            )}
          </div>
        </div>
      )}

      <div className="settings-group">
        <div className="settings-group-card">
          <SettingsCell
            icon={<IconBell size={18} />}
            title="Inbox"
            subtitle={unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
            onClick={onOpenInbox}
          />
          {showMute && (
            <SettingsToggleRow
              icon={<IconBell size={18} />}
              title="Mute this trip"
              subtitle="No push alerts for this trip"
              checked={muted}
              onChange={onToggleMute}
              label="Mute this trip"
            />
          )}
          {showDigest && (
            <SettingsToggleRow
              icon={<IconClipboardList size={18} />}
              title="Daily digest"
              subtitle="One summary instead of a push per event"
              checked={digestOn}
              onChange={onToggleDigest}
              label="Daily digest"
            />
          )}
          {showQuiet && (
            <SettingsToggleRow
              icon={<IconBell size={18} />}
              title="Quiet hours"
              subtitle={quiet.enabled ? `${quiet.startTime}–${quiet.endTime}` : 'Pause push during a window'}
              checked={quiet.enabled}
              onChange={onToggleQuiet}
              label="Quiet hours"
              disabled={quietBusy}
            >
              {quiet.enabled && (
                <div className="settings-quiet-times">
                  <input
                    type="time"
                    className="input-field"
                    value={quiet.startTime}
                    aria-label="Quiet hours start"
                    onChange={(e) => onQuietStart(e.target.value)}
                  />
                  <span>to</span>
                  <input
                    type="time"
                    className="input-field"
                    value={quiet.endTime}
                    aria-label="Quiet hours end"
                    onChange={(e) => onQuietEnd(e.target.value)}
                  />
                </div>
              )}
            </SettingsToggleRow>
          )}
          {!showTypePrefs && showPassReminders && (
            <SettingsToggleRow
              icon={<IconClipboardList size={18} />}
              title="Pass reminders"
              subtitle="24h before departure, 3h for flights and trains"
              checked={passRemindersOn}
              onChange={onTogglePassReminders}
              label="Pass reminders"
            />
          )}
        </div>
      </div>
    </SettingsSubscreenFrame>
  );
}
