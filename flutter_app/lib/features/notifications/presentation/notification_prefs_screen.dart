import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../app/auth_state.dart';
import '../../../core/settings/app_settings.dart';
import '../../../data/providers.dart';
import '../../../domain/repositories/notification_prefs_repository.dart';
import '../../../l10n/l10n_ext.dart';
import '../../../shared/theme/app_icons.dart';
import '../../../shared/widgets/app_scaffold.dart';
import '../../settings/presentation/settings_widgets.dart';
import '../../trips/application/trips_providers.dart';
import '../../../core/platform/location_gateway.dart' show locationGatewayProvider;
import '../../../core/platform/push_gateway.dart' show PushPermission;
import '../application/notification_prefs_providers.dart';
import '../application/push_providers.dart';

/// Per-type switches, quiet hours, digest and muted trips. Rows appear only with their flag.
class NotificationPrefsScreen extends ConsumerStatefulWidget {
  const NotificationPrefsScreen({super.key});

  @override
  ConsumerState<NotificationPrefsScreen> createState() => _NotificationPrefsScreenState();
}

class _NotificationPrefsScreenState extends ConsumerState<NotificationPrefsScreen> {
  NotificationTypePrefs? _optimisticTypes;

  Future<void> _time(BuildContext context, QuietHoursPref p, {required bool start}) async {
    final cur = (start ? p.startTime : p.endTime).split(':');
    final picked = await showTimePicker(
      context: context,
      initialTime: TimeOfDay(hour: int.tryParse(cur[0]) ?? 22, minute: int.tryParse(cur[1]) ?? 0),
    );
    if (picked == null) return;
    final v = '${picked.hour.toString().padLeft(2, '0')}:${picked.minute.toString().padLeft(2, '0')}';
    await _saveQuiet(start ? p.copyWith(startTime: v) : p.copyWith(endTime: v));
  }

  Future<void> _saveQuiet(QuietHoursPref p) async {
    final tz = await ref.read(deviceTimezoneProvider.future);
    await ref.read(notificationPrefsRepositoryProvider).setQuietHours(p.copyWith(timezone: tz));
    ref.invalidate(quietHoursProvider);
  }

  Future<void> _saveTypePrefs(NotificationTypePrefs prev, NotificationTypePrefs next) async {
    setState(() => _optimisticTypes = next);
    try {
      await ref.read(notificationPrefsRepositoryProvider).setTypePrefs(next);
      ref.invalidate(notificationTypePrefsProvider);
      if (mounted) setState(() => _optimisticTypes = null);
    } catch (_) {
      if (!mounted) return;
      setState(() => _optimisticTypes = prev);
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(context.l10n.notifTypeSaveError)));
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final typePrefsFlag = ref.watch(flagProvider(('enableNotificationTypePrefs', null))).value ?? false;
    final quietFlag = ref.watch(flagProvider(('enableQuietHours', null))).value ?? false;
    final digestFlag = ref.watch(flagProvider(('enableDigestNotifications', null))).value ?? false;
    final signedIn = ref.watch(authStateProvider.select((a) => a.user != null && !a.isLocalOnly));
    final serverTypes = ref.watch(notificationTypePrefsProvider).value ?? const NotificationTypePrefs();
    final typePrefs = _optimisticTypes ?? serverTypes;
    final passReminders = ref.watch(passRemindersEnabledProvider);
    final quiet = ref.watch(quietHoursProvider).value ?? const QuietHoursPref();
    final digest = ref.watch(digestProvider).value ?? false;
    final trips = ref.watch(tripsProvider).value ?? const [];

    return AppScaffold(
      appBar: AppBar(
        title: const Text('Notification preferences'),
        leading: IconButton(
          tooltip: MaterialLocalizations.of(context).backButtonTooltip,
          icon: const Icon(AppIcons.back, size: 20),
          onPressed: () => context.pop(),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.only(bottom: 32),
        children: [
          if (typePrefsFlag)
            SettingsSection(
              title: l10n.notifTypesSection,
              children: [
                if (signedIn) ...[
                  SettingsSwitchTile(
                    key: const Key('notif-type-expenses'),
                    icon: Icons.receipt_long_outlined,
                    title: l10n.notifTypeExpensesTitle,
                    subtitle: l10n.notifTypeExpensesSubtitle,
                    value: typePrefs.expenses,
                    onChanged: (v) => _saveTypePrefs(typePrefs, typePrefs.copyWith(expenses: v)),
                  ),
                  SettingsSwitchTile(
                    key: const Key('notif-type-payments'),
                    icon: Icons.payments_outlined,
                    title: l10n.notifTypePaymentsTitle,
                    subtitle: l10n.notifTypePaymentsSubtitle,
                    value: typePrefs.payments,
                    onChanged: (v) => _saveTypePrefs(typePrefs, typePrefs.copyWith(payments: v)),
                  ),
                  SettingsSwitchTile(
                    key: const Key('notif-type-members'),
                    icon: Icons.group_outlined,
                    title: l10n.notifTypeMembersTitle,
                    subtitle: l10n.notifTypeMembersSubtitle,
                    value: typePrefs.members,
                    onChanged: (v) => _saveTypePrefs(typePrefs, typePrefs.copyWith(members: v)),
                  ),
                ],
                SettingsSwitchTile(
                  key: const Key('notif-type-pass-reminders'),
                  icon: Icons.flight_takeoff_rounded,
                  title: l10n.notifTypePassRemindersTitle,
                  subtitle: l10n.notifTypePassRemindersSubtitle,
                  value: passReminders,
                  onChanged: (v) => ref.read(passRemindersEnabledProvider.notifier).set(v),
                ),
              ],
            ),
          SettingsSection(title: 'Push notifications', children: [_PushTile()]),
          if (quietFlag)
            SettingsSection(
              title: 'Quiet hours',
              children: [
                SettingsSwitchTile(
                  key: const Key('quiet-enabled'),
                  icon: Icons.bedtime_outlined,
                  title: 'Pause push alerts overnight',
                  subtitle: 'Alerts in this window arrive in your notification list instead',
                  value: quiet.enabled,
                  onChanged: (v) => _saveQuiet(quiet.copyWith(enabled: v)),
                ),
                if (quiet.enabled) ...[
                  SettingsTile(
                    key: const Key('quiet-start'),
                    icon: Icons.schedule_rounded,
                    title: 'From',
                    subtitle: quiet.startTime,
                    onTap: () => _time(context, quiet, start: true),
                  ),
                  SettingsTile(
                    key: const Key('quiet-end'),
                    icon: Icons.alarm_rounded,
                    title: 'Until',
                    subtitle: quiet.endTime,
                    onTap: () => _time(context, quiet, start: false),
                  ),
                ],
              ],
            ),
          if (digestFlag)
            SettingsSection(
              title: 'Daily digest',
              children: [
                SettingsSwitchTile(
                  key: const Key('digest-enabled'),
                  icon: Icons.mark_email_unread_outlined,
                  title: 'Bundle alerts into one daily summary',
                  value: digest,
                  onChanged: (v) async {
                    await ref.read(notificationPrefsRepositoryProvider).setDigest(v);
                    ref.invalidate(digestProvider);
                  },
                ),
              ],
            ),
          SettingsSection(
            title: 'Muted trips',
            children: [
              if (trips.isEmpty) const SettingsTile(title: 'No trips yet'),
              for (final t in trips) _MuteTile(tripId: t.id, name: t.name),
            ],
          ),
        ],
      ),
    );
  }
}

class _MuteTile extends ConsumerWidget {
  const _MuteTile({required this.tripId, required this.name});

  final String tripId;
  final String name;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final muted = ref.watch(tripMutedProvider(tripId)).value ?? false;
    return SettingsSwitchTile(
      key: Key('mute-$tripId'),
      icon: Icons.notifications_off_outlined,
      title: name,
      subtitle: muted ? 'Muted' : null,
      value: muted,
      onChanged: (v) async {
        await ref.read(notificationPrefsRepositoryProvider).setTripMuted(tripId, v);
        ref.invalidate(tripMutedProvider(tripId));
      },
    );
  }
}

class _PushTile extends ConsumerWidget {
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final status = ref.watch(pushControllerProvider).value;
    final (subtitle, canEnable) = switch (status) {
      PushPermission.granted => ('On for this device', false),
      PushPermission.denied => ('Blocked. Turn it on in your phone settings.', false),
      PushPermission.unavailable => ('Not available in this build', false),
      _ => ('Off. Tap to turn on.', true),
    };
    final denied = status == PushPermission.denied;
    return SettingsTile(
      key: const Key('push-tile'),
      icon: Icons.notifications_none_rounded,
      title: 'Alerts on this device',
      subtitle: subtitle,
      trailing: denied
          ? TextButton(
              key: const Key('push-open-settings'),
              onPressed: () => ref.read(locationGatewayProvider).openAppSettings(),
              child: const Text('Open settings'),
            )
          : null,
      onTap: canEnable ? () => ref.read(pushControllerProvider.notifier).enable() : null,
    );
  }
}
