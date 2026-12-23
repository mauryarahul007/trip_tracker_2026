import 'dart:convert';

import 'package:flutter/material.dart';

import '../../../l10n/l10n_ext.dart';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../app/auth_state.dart';
import '../../../core/clock.dart';
import '../../../core/platform/haptics.dart' show HapticsLevel;
import '../../../core/platform/share_service.dart';
import '../../../core/settings/app_settings.dart';
import '../../../data/backup/backup_service.dart';
import '../../../data/providers.dart';
import '../../../domain/logic/changelog.g.dart';
import '../../../domain/logic/currency.dart' show defaultExchangeRates;
import '../../../domain/logic/csv_export.dart' show summarizeBackup;
import '../../../shared/theme/app_icons.dart';
import '../../../shared/theme/system_accent.dart';
import '../../../shared/theme/app_tokens.dart';
import '../../../shared/widgets/app_scaffold.dart';
import '../../../shared/widgets/bento_tile.dart';
import '../../../shared/widgets/confirm_dialog.dart';
import '../../auth/application/app_lock.dart';
import '../../../domain/logic/currency.dart' show getCurrencySymbol, formatAmount;
import '../../../domain/logic/latest_trip.dart';
import '../../../domain/logic/trip_utilities.dart' show formatRelativeTime;
import '../../../domain/models/trip.dart';
import '../../../shared/widgets/app_sheet.dart';
import '../../expenses/application/expenses_providers.dart' show myMemberIdProvider, tripSettlementProvider;
import '../../expenses/presentation/closeout_sheet.dart';
import '../../expenses/presentation/trip_tools_sheet.dart' show TripToolsSheet, textFilePickerProvider;
import '../../notifications/application/notification_providers.dart' show unreadNotificationCountProvider;
import '../../travel/presentation/live_location_share_modal.dart';
import '../../trips/application/trips_providers.dart' show tripsProvider;
import '../../trips/presentation/widgets/share_trip_sheet.dart';
import '../application/settings_data.dart';
import '../../trips/presentation/widgets/home_dock.dart';
import 'settings_widgets.dart';
import '../../../core/platform/heavy_parse.dart';

final backupServiceProvider = Provider<BackupService>(
  (ref) => BackupService(
    ref.watch(tripRepositoryProvider),
    ref.watch(memberRepositoryProvider),
    ref.watch(expenseRepositoryProvider),
  ),
);

/// Global settings (web `SettingsView`): profile, appearance, notifications, security,
/// data, about, help. Each row is flag-aware; trip-level settings live on the trip.
class SettingsScreen extends ConsumerStatefulWidget {
  const SettingsScreen({super.key});

  @override
  ConsumerState<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends ConsumerState<SettingsScreen> {
  final _search = TextEditingController();
  var _query = '';
  var _tab = 0;
  var _searching = false;

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  void _say(String m) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(m, key: const Key('settings-message'))));
  }

  Future<void> _rename() async {
    final auth = ref.read(authStateProvider);
    final c = TextEditingController(text: auth.user?.displayName ?? '');
    final name = await AppSheet.show<String>(
      context: context,
      title: 'Your name',
      builder: (ctx) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            TextField(
              key: const Key('profile-name-field'),
              controller: c,
              autofocus: true,
              textCapitalization: TextCapitalization.words,
              decoration: const InputDecoration(hintText: 'Display name'),
              onSubmitted: (v) => Navigator.pop(ctx, v.trim()),
            ),
            const SizedBox(height: 16),
            FilledButton(
              key: const Key('profile-name-save'),
              onPressed: () => Navigator.pop(ctx, c.text.trim()),
              child: const Text('Save'),
            ),
          ],
        ),
      ),
    );
    // No c.dispose(): the sheet is still animating out and would read a disposed controller.
    if (name == null || name.isEmpty) return;
    try {
      await ref.read(authRepositoryProvider).updateDisplayName(name);
    } catch (_) {
      _say('Could not update your name. Check your connection and try again.');
    }
  }

  Future<void> _pickCurrency() async {
    final codes = defaultExchangeRates.keys.toList()..sort();
    final picked = await AppSheet.show<String>(
      context: context,
      title: 'Default currency',
      builder: (ctx) => ConstrainedBox(
        // Long list: cap at half the screen so it scrolls instead of filling it.
        constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(ctx).height * 0.5),
        child: ListView(
          shrinkWrap: true,
          children: [
            ListTile(
              key: const Key('currency-trip'),
              title: const Text("Follow each trip's currency"),
              onTap: () => Navigator.pop(ctx, ''),
            ),
            for (final c in codes)
              ListTile(key: Key('currency-$c'), title: Text(c), onTap: () => Navigator.pop(ctx, c)),
          ],
        ),
      ),
    );
    if (picked == null) return;
    await ref.read(defaultCurrencyPrefProvider.notifier).set(picked.isEmpty ? null : picked);
  }

  Future<void> _toggleLock(bool on) async {
    final ok = await ref.read(biometricLockEnabledProvider.notifier).setEnabled(on);
    if (!ok) {
      _say(
        on
            ? 'Biometric lock needs a device with Face ID, fingerprint or a screen lock set up.'
            : 'App lock stays on until this phone confirms it is you.',
      );
    }
  }

  Future<void> _export() async {
    final json = await ref.read(backupServiceProvider).exportJson(now: ref.read(nowProvider)());
    final day = ref.read(nowProvider)().toIso8601String().substring(0, 10);
    await ref
        .read(shareServiceProvider)
        .shareFile(
          utf8.encode(json),
          fileName: 'triptracker-backup-$day.json',
          mimeType: 'application/json',
          subject: 'Trip Tracker backup',
        );
    _say('Backup ready to save or share.');
  }

  Future<void> _import() async {
    final text = await ref.read(textFilePickerProvider)(extensions: const ['json', 'triptracker']);
    if (text == null) return;
    final s = await parseText(summarizeBackup, text);
    if (!mounted) return;
    if (!s.valid) {
      _say(s.error ?? 'That file is not a valid backup.');
      return;
    }
    if (!mounted) return;
    final ok = await ConfirmDialog.show(
      context: context,
      title: 'Restore backup?',
      message:
          'This adds ${s.tripCount} trip(s) and ${s.expenseCount} expense(s) as new trips. Importing the same file twice creates duplicates.',
      confirmLabel: 'Restore',
    );
    final user = ref.read(authStateProvider).user;
    if (!ok || user == null) return;
    final r = await ref.read(backupServiceProvider).restore(text, userId: user.id, userName: user.displayName ?? 'Me');
    _say(r.ok ? 'Restored ${r.trips} trip(s) and ${r.expenses} expense(s).' : (r.error ?? 'Restore failed.'));
  }

  Future<void> _seedDemo() async {
    final user = ref.read(authStateProvider).user;
    if (user == null) return;
    final r = await ref
        .read(backupServiceProvider)
        .restore(buildDemoBackupJson(ref.read(nowProvider)()), userId: user.id, userName: user.displayName ?? 'Me');
    _say(r.ok ? 'Added the demo trip "Goa Weekend (Demo)".' : (r.error ?? 'Could not add the demo trip.'));
  }

  Future<void> _signOut() async {
    final ok = await ConfirmDialog.show(
      context: context,
      title: 'Sign out?',
      message: 'Unsynced changes are sent first. Data on this device is cleared.',
      confirmLabel: 'Sign out',
    );
    if (ok) await ref.read(authRepositoryProvider).signOut();
  }

  /// One settings page: a flat list under its own app bar (WhatsApp-style drill-down).
  void _open(String title, List<Widget> Function(WidgetRef r) rows, {Key? key}) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => _SettingsPage(key: key, title: title, rows: rows),
      ),
    );
  }

  /// Theme and haptics sit on the main page as segmented rows (web `Appearance` section).
  List<Widget> _appearanceRows(WidgetRef r) {
    final themeMode = r.watch(themeModePrefProvider);
    return [
      if (context.tokens.horizon)
        HorizonThemePicker(value: themeMode, onChanged: (v) => r.read(themeModePrefProvider.notifier).set(v))
      else
        SettingsSegmentedTile<String>(
          key: const Key('settings-theme'),
          icon: Icons.wb_sunny_outlined,
          title: 'Appearance',
          subtitle: switch (themeMode) {
            'light' => 'Light',
            'dark' => 'Dark',
            _ => 'Follows your phone',
          },
          value: themeMode,
          options: const [
            ('light', 'Light', Icons.wb_sunny_outlined),
            ('dark', 'Dark', Icons.nightlight_outlined),
            ('system', 'Auto', Icons.smartphone_rounded),
          ],
          onChanged: (v) => r.read(themeModePrefProvider.notifier).set(v),
        ),
      SettingsSegmentedTile<HapticsLevel>(
        key: const Key('settings-haptics'),
        icon: Icons.vibration_rounded,
        title: 'Haptics',
        subtitle: switch (r.watch(hapticsLevelPrefProvider)) {
          HapticsLevel.all => 'Every tap',
          HapticsLevel.important => 'Key actions only',
          HapticsLevel.off => 'Off',
        },
        value: r.watch(hapticsLevelPrefProvider),
        options: const [
          (HapticsLevel.all, 'All', null),
          (HapticsLevel.important, 'Important', null),
          (HapticsLevel.off, 'Off', null),
        ],
        onChanged: (v) => r.read(hapticsLevelPrefProvider.notifier).set(v),
      ),
    ];
  }

  /// The rest of the display and feedback options, one tap away from Appearance.
  List<Widget> _displayRows(WidgetRef r) {
    final amoled = r.watch(amoledPrefProvider);
    final amoledFlag = r.watch(flagProvider(('enableAmoledTheme', null))).value ?? false;
    final currency = r.watch(defaultCurrencyPrefProvider);
    return [
      if (amoledFlag)
        SettingsSwitchTile(
          key: const Key('settings-amoled'),
          icon: Icons.contrast_rounded,
          title: 'Pure black dark mode',
          subtitle: 'Saves battery on OLED screens. Applies when the theme is dark.',
          value: amoled,
          onChanged: (v) => r.read(amoledPrefProvider.notifier).set(v),
        ),
      if ((r.watch(flagProvider((dynamicColorFlag, null))).value ?? true) &&
          r.watch(systemAccentProvider).value != null)
        SettingsSwitchTile(
          key: const Key('settings-dynamic-color'),
          icon: Icons.palette_rounded,
          title: 'Match phone colours',
          subtitle: 'Tints buttons, tabs and highlights from your wallpaper (Android 12 and up)',
          value: r.watch(dynamicColorPrefProvider),
          onChanged: (v) => r.read(dynamicColorPrefProvider.notifier).set(v),
        ),
      if (r.watch(flagProvider(('enableHighContrast', null))).value ?? true)
        SettingsSwitchTile(
          key: const Key('settings-high-contrast'),
          icon: Icons.format_color_text_rounded,
          title: 'High contrast',
          subtitle: 'Darker text and stronger borders, easier to read in sunlight',
          value: r.watch(highContrastPrefProvider),
          onChanged: (v) => r.read(highContrastPrefProvider.notifier).set(v),
        ),
      if (r.watch(flagProvider(('enableReduceMotion', null))).value ?? true)
        SettingsSwitchTile(
          key: const Key('settings-reduce-motion'),
          icon: Icons.animation_rounded,
          title: 'Reduce motion',
          subtitle: 'Numbers, bars and sections jump to their final state instead of animating',
          value: r.watch(reduceMotionPrefProvider),
          onChanged: (v) => r.read(reduceMotionPrefProvider.notifier).set(v),
        ),
      if (r.watch(flagProvider(('enableSummaryCollapse', null))).value ?? true)
        SettingsSwitchTile(
          key: const Key('settings-summary-collapse'),
          icon: Icons.unfold_less_rounded,
          title: 'Collapse Trip numbers',
          subtitle: 'Open the Summary with the numbers and charts folded away; tap to expand',
          value: r.watch(summaryCollapsePrefProvider),
          onChanged: (v) => r.read(summaryCollapsePrefProvider.notifier).set(v),
        ),
      if (r.watch(flagProvider(('enableFeedbackPack', null))).value ?? true)
        SettingsSwitchTile(
          key: const Key('settings-sound'),
          icon: Icons.volume_up_rounded,
          title: 'Sound feedback',
          subtitle: 'A soft click when you settle, save or undo',
          value: r.watch(soundFeedbackPrefProvider),
          onChanged: (v) => r.read(soundFeedbackPrefProvider.notifier).set(v),
        ),
      SettingsTile(
        key: const Key('settings-currency'),
        icon: Icons.payments_outlined,
        title: 'Default currency',
        subtitle: currency ?? "Follows each trip's currency",
        onTap: _pickCurrency,
      ),
    ];
  }

  List<Widget> _notificationRows(WidgetRef r) => [
    SettingsTile(
      key: const Key('settings-inbox'),
      icon: Icons.notifications_none_rounded,
      title: 'Notifications',
      subtitle: switch (r.watch(unreadNotificationCountProvider)) {
        0 => 'All caught up',
        final n => '$n unread',
      },
      onTap: () => context.push('/notifications'),
    ),
    SettingsTile(
      key: const Key('settings-notifications'),
      icon: Icons.notifications_none_rounded,
      title: 'Notification preferences',
      subtitle: 'Quiet hours, daily digest, muted trips',
      onTap: () => context.push('/settings/notifications'),
    ),
    SettingsSwitchTile(
      key: const Key('settings-pass-reminders'),
      icon: Icons.flight_takeoff_rounded,
      title: 'Travel pass reminders',
      subtitle: 'A reminder 24 hours and 3 hours before flights and trains',
      value: r.watch(passRemindersEnabledProvider),
      onChanged: (v) => r.read(passRemindersEnabledProvider.notifier).set(v),
    ),
  ];

  List<Widget> _securityRows(WidgetRef r) => [
    SettingsSwitchTile(
      key: const Key('settings-biometric'),
      icon: Icons.fingerprint_rounded,
      title: 'Lock with Face ID / fingerprint',
      subtitle: 'Ask to unlock after the app has been in the background',
      value: r.watch(biometricLockEnabledProvider),
      onChanged: _toggleLock,
    ),
  ];

  List<Widget> _dataRows(WidgetRef r) => [
    SettingsTile(
      key: const Key('settings-export'),
      icon: Icons.download_rounded,
      title: 'Export backup',
      subtitle: 'All trips on this device as a JSON file',
      onTap: _export,
    ),
    SettingsTile(
      key: const Key('settings-import'),
      icon: Icons.upload_rounded,
      title: 'Restore backup',
      subtitle: 'Adds the trips in a backup file as new trips',
      onTap: _import,
    ),
  ];

  List<Widget> _helpRows(WidgetRef r) => [
    SettingsTile(
      key: const Key('settings-report-bug'),
      icon: Icons.bug_report_outlined,
      title: 'Report a problem',
      onTap: () => context.push('/settings/report-bug'),
    ),
    if (r.watch(flagProvider(('enableFeatureSuggestions', null))).value ?? false)
      SettingsTile(
        key: const Key('settings-feature-request'),
        icon: Icons.lightbulb_outline_rounded,
        title: 'Suggest a feature',
        onTap: () => context.push('/settings/feature-request'),
      ),
    if (r.watch(flagProvider(('enableDemoSeeding', null))).value ?? false)
      SettingsTile(
        key: const Key('settings-seed-demo'),
        icon: Icons.auto_awesome_rounded,
        title: 'Seed Demo Trip',
        subtitle: 'Try the app with a sample trip, expenses and splits',
        onTap: _seedDemo,
      ),
    SettingsTile(
      key: const Key('settings-diagnostics'),
      icon: Icons.monitor_heart_outlined,
      title: 'Diagnostics',
      subtitle: 'Sync status and recent logs',
      onTap: () => context.push('/settings/diagnostics'),
    ),
  ];

  List<Widget> _aboutRows(WidgetRef r) {
    final version = r.watch(appVersionProvider).value;
    return [
      SettingsTile(
        key: const Key('settings-about-version'),
        icon: Icons.info_outline_rounded,
        title: 'Version',
        subtitle: version == null ? '' : '${version.version} (${version.build})',
      ),
      if (r.watch(flagProvider(('enableWhatsNewHub', null))).value ?? false)
        SettingsTile(
          key: const Key('settings-whats-new'),
          icon: Icons.auto_awesome_rounded,
          title: "What's new",
          onTap: () => _showChangelog(context),
        ),
      SettingsTile(
        key: const Key('settings-privacy'),
        icon: Icons.privacy_tip_outlined,
        title: 'Privacy Policy',
        onTap: () => context.push('/privacy'),
      ),
      SettingsTile(
        key: const Key('settings-terms'),
        icon: Icons.description_outlined,
        title: 'Terms of Service',
        onTap: () => context.push('/terms'),
      ),
    ];
  }

  List<Widget> _accountRows(WidgetRef r) => [
    SettingsTile(
      key: const Key('settings-delete'),
      title: 'Delete Account',
      subtitle: 'Permanently delete your account and owned trips',
      icon: Icons.delete_outline_rounded,
      danger: true,
      onTap: () => context.push('/delete-account'),
    ),
  ];

  List<Widget> _dataSaverRows(WidgetRef r) => [
    if (r.watch(flagProvider(('enableDataSaverMode', null))).value ?? false)
      SettingsSwitchTile(
        key: const Key('settings-data-saver'),
        icon: Icons.data_saver_on_rounded,
        title: 'Data saver',
        subtitle: r.watch(dataSaverPrefProvider) ? 'Map stays collapsed' : 'Map opens as usual',
        value: r.watch(dataSaverPrefProvider),
        onChanged: (v) => r.read(dataSaverPrefProvider.notifier).set(v),
      ),
  ];

  /// "This Trip" rows for the trip the user is most likely in (happening now, else next, else latest).
  List<Widget> _tripRows(WidgetRef r, String tripId) {
    final trip = r.watch(tripsProvider).value?.where((t) => t.id == tripId).firstOrNull;
    if (trip == null) return const [];
    final result = r.watch(tripSettlementProvider(tripId));
    final outstanding = result?.transfers.fold<double>(0, (s, t) => s + t.amount) ?? 0;
    final symbol = getCurrencySymbol(trip.baseCurrency);
    final geotagFlag = r.watch(flagProvider(('enableGeotagging', null))).value ?? true;
    return [
      SettingsTile(
        key: const Key('settings-trip-share'),
        icon: Icons.person_add_alt_1_outlined,
        title: 'Invite & Share Trip',
        subtitle: trip.name,
        onTap: () => AppSheet.show<void>(
          context: context,
          title: 'Invite travelers',
          builder: (_) => ShareTripSheet(tripId: tripId),
        ),
      ),
      SettingsTile(
        key: const Key('settings-trip-tools'),
        icon: Icons.build_outlined,
        title: 'Trip Tools',
        subtitle: 'Splits, exports and quick actions',
        onTap: () => AppSheet.show<void>(
          context: context,
          builder: (_) => TripToolsSheet(tripId: tripId),
        ),
      ),
      SettingsTile(
        key: const Key('settings-trip-settings'),
        icon: Icons.tune_rounded,
        title: 'Trip settings',
        subtitle: 'Money rules, categories, freeze and archive',
        onTap: () => context.push('/trip/$tripId/settings'),
      ),
      if (geotagFlag)
        SettingsSwitchTile(
          key: const Key('settings-geotag'),
          icon: Icons.place_outlined,
          title: 'Geotag expenses',
          subtitle: 'Save a place with each expense',
          value: r.watch(geotagExpensesPrefProvider),
          onChanged: (v) => r.read(geotagExpensesPrefProvider.notifier).set(v),
        ),
      SettingsTile(
        key: const Key('settings-live-location'),
        icon: Icons.my_location_rounded,
        title: 'Live location',
        subtitle: 'Share your position for 12 hours',
        onTap: () => LiveLocationShareModal.show(
          context,
          tripId: tripId,
          memberId: r.read(myMemberIdProvider(tripId)) ?? '',
          userId: r.read(authStateProvider).userId ?? '',
        ),
      ),
      if (!trip.closed)
        SettingsTile(
          key: const Key('settings-close-trip'),
          icon: Icons.verified_user_outlined,
          title: 'Close Trip',
          subtitle: result == null
              ? 'Settle up and lock the trip'
              : outstanding <= 0
              ? 'Everything is settled'
              : '${formatAmount(outstanding, symbol)} still unsettled',
          onTap: () => AppSheet.show<void>(
            context: context,
            builder: (_) => CloseoutSheet(tripId: tripId),
          ),
        ),
    ];
  }

  List<Widget> _dataSectionRows(WidgetRef r) {
    final archived = (r.watch(tripsProvider).value ?? const <Trip>[]).where((t) => t.archived).length;
    final size = r.watch(storageUsageProvider).value;
    return [
      ..._dataSaverRows(r),
      SettingsTile(
        key: const Key('settings-storage'),
        icon: Icons.pie_chart_outline_rounded,
        title: 'Storage and Data',
        subtitle: 'Space used on this phone and cache',
        trailing: size == null ? null : SettingsBadge(formatBytes(size.totalBytes)),
        onTap: () => context.push('/settings/storage'),
      ),
      SettingsTile(
        key: const Key('settings-archived'),
        icon: Icons.archive_outlined,
        title: 'Archived Trips',
        subtitle: archived == 0 ? 'No archived trips' : '$archived archived',
        onTap: () => context.push('/settings/archived'),
      ),
      SettingsTile(
        key: const Key('settings-backups'),
        icon: Icons.download_rounded,
        title: 'Backups',
        subtitle: 'Export or restore all your trips as a JSON file',
        onTap: () => _open('Backups', _dataRows),
      ),
    ];
  }

  /// Flag `enableTabbedSettings`: the same rows as the long list, behind App / This trip / Account.
  List<Widget> _tabbed(String? tripId, bool security) {
    final labels = ['App', if (tripId != null) 'This trip', 'Account'];
    final tab = _tab.clamp(0, labels.length - 1);
    final theme = switch (ref.watch(themeModePrefProvider)) {
      'light' => 'Light',
      'dark' => 'Dark',
      _ => 'Follows your phone',
    };
    final haptics = switch (ref.watch(hapticsLevelPrefProvider)) {
      HapticsLevel.all => 'all',
      HapticsLevel.important => 'key actions',
      HapticsLevel.off => 'off',
    };
    final size = ref.watch(storageUsageProvider).value;
    final horizon = context.tokens.horizon;
    Widget page(String key, IconData icon, String title, String subtitle, List<Widget> Function(WidgetRef r) rows) =>
        SettingsTile(key: Key(key), icon: icon, title: title, subtitle: subtitle, onTap: () => _open(title, rows));
    final trip = tripId == null ? null : ref.watch(tripsProvider).value?.where((t) => t.id == tripId).firstOrNull;
    final body = switch (labels[tab]) {
      'App' => [
        SettingsSection(
          title: 'Look and feel',
          children: [
            page(
              'settings-page-display',
              Icons.wb_sunny_outlined,
              'Theme and display',
              '$theme · haptics $haptics',
              (r) => [..._appearanceRows(r), ..._displayRows(r).where((w) => w.key != const Key('settings-currency'))],
            ),
            page(
              'settings-page-notifications',
              Icons.notifications_none_rounded,
              'Notifications',
              'Quiet hours, pass reminders',
              // The Alerts tab is the inbox under Horizon.
              (r) => [..._notificationRows(r).where((w) => !horizon || w.key != const Key('settings-inbox'))],
            ),
          ],
        ),
        SettingsSection(
          title: 'Your phone and data',
          children: [
            if (security)
              page(
                'settings-page-security',
                Icons.lock_outline_rounded,
                'Privacy and security',
                'App lock',
                _securityRows,
              ),
            page(
              'settings-page-data',
              Icons.storage_rounded,
              'Data and storage',
              size == null ? 'Backups, archived trips' : '${formatBytes(size.totalBytes)} · backups, archived',
              _dataSectionRows,
            ),
            page(
              'settings-page-help',
              Icons.help_outline_rounded,
              'Help and about',
              "Report a problem, what's new",
              (r) => [..._helpRows(r), ..._aboutRows(r)],
            ),
          ],
        ),
      ],
      // Close trip and geotag live in Trip settings, so they are not repeated here.
      'This trip' => [
        SettingsSection(
          title: trip?.name ?? '',
          children: [
            ..._tripRows(
              ref,
              tripId!,
            ).where((w) => w.key != const Key('settings-close-trip') && w.key != const Key('settings-geotag')),
          ],
        ),
      ],
      _ => [
        SettingsSection(
          title: 'You',
          children: [
            SettingsTile(
              key: const Key('settings-name'),
              icon: Icons.edit_outlined,
              title: 'Your name',
              subtitle: ref.watch(authStateProvider).user?.displayName ?? 'Traveler',
              onTap: _rename,
            ),
            ..._displayRows(ref).where((w) => w.key == const Key('settings-currency')),
          ],
        ),
        SettingsSection(title: '', children: [_signOutRow()]),
        SettingsSection(title: 'Danger zone', children: _accountRows(ref)),
      ],
    };
    return [SettingsTabs(labels: labels, selected: tab, onChanged: (i) => setState(() => _tab = i)), ...body];
  }

  Widget _signOutRow() => SettingsTile(
    key: const Key('settings-signout'),
    icon: Icons.logout_rounded,
    title: 'Sign Out',
    subtitle: 'Sign out on this device',
    danger: true,
    onTap: _signOut,
  );

  /// Every settings row from every page that matches [q] (tiles only: they carry a title and subtitle).
  List<Widget> _matches(String q, bool security) {
    final all = [
      ..._appearanceRows(ref),
      ..._displayRows(ref),
      ..._dataSaverRows(ref),
      ..._notificationRows(ref),
      if (security) ..._securityRows(ref),
      ..._dataRows(ref),
      ..._helpRows(ref),
      ..._aboutRows(ref),
      ..._accountRows(ref),
    ];
    final needle = q.toLowerCase();
    bool hit(String? t) => t != null && t.toLowerCase().contains(needle);
    return [
      for (final w in all)
        if (w is SettingsTile
            ? hit(w.title) || hit(w.subtitle)
            : w is SettingsSwitchTile
            ? hit(w.title) || hit(w.subtitle)
            : w is SettingsSegmentedTile && (hit(w.title) || hit(w.subtitle)))
          w,
    ];
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authStateProvider);
    final biometricFlag = ref.watch(flagProvider(('enableBiometricAuth', null))).value ?? false;
    final version = ref.watch(appVersionProvider).value;
    final isLocal = auth.isLocalOnly;
    final tripId = latestTripId(ref.watch(tripsProvider).value ?? const [], ref.watch(nowProvider)());
    final tokens = context.tokens;
    final profileName = auth.user?.displayName ?? 'Traveler';
    final baseSub = auth.userEmail?.trim().isNotEmpty == true
        ? auth.userEmail!
        : (isLocal ? 'Saved on this device only' : 'Signed in');
    final tripCount = (ref.watch(tripsProvider).value ?? const <Trip>[]).where((t) => !t.archived).length;
    // Horizon: "rahul@example.com · 3 trips", like the mockup.
    final profileSub = tokens.horizon && tripCount > 0
        ? '$baseSub · ${context.l10n.horizonTripsCount(tripCount)}'
        : baseSub;

    final storageSize = ref.watch(storageUsageProvider).value;
    final lastSynced = ref.watch(lastSyncedProvider);
    final profileStorage = storageSize == null ? null : formatBytes(storageSize.totalBytes);
    final profileSync = isLocal
        ? 'Device only'
        : lastSynced == null
        ? null
        : 'Synced ${formatRelativeTime(lastSynced.millisecondsSinceEpoch)}';
    final horizon = ref.watch(horizonNavProvider);
    final tabbed = ref.watch(flagProvider(('enableTabbedSettings', null))).value ?? true;
    final showSearch = !tabbed || _searching;
    return wrapHomeBody(
      context,
      ref,
      HomeTab.me,
      AppScaffold(
        backgroundColor: tokens.bgSurface,
        appBar: AppBar(
          title: Text(horizon ? context.l10n.horizonMeTitle : 'Settings'),
          actions: [
            if (tabbed)
              IconButton(
                key: const Key('settings-search-toggle'),
                tooltip: _searching ? 'Close search' : 'Search settings',
                icon: Icon(_searching ? Icons.close_rounded : Icons.search_rounded),
                onPressed: () => setState(() {
                  _searching = !_searching;
                  _search.clear();
                  _query = '';
                }),
              ),
          ],
          // Under the Horizon dock this is a top-level tab, so there is nothing to go back to.
          automaticallyImplyLeading: false,
          leading: horizon
              ? null
              : IconButton(
                  tooltip: MaterialLocalizations.of(context).backButtonTooltip,
                  icon: const Icon(AppIcons.back, size: 20),
                  onPressed: () => context.pop(),
                ),
        ),
        bottomNavigationBar: buildHomeDock(context, ref, HomeTab.me),
        body: Align(
          alignment: Alignment.topCenter,
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 640),
            child: ListView(
              padding: const EdgeInsets.only(bottom: 32),
              children: [
                SettingsProfileHeader(
                  name: profileName,
                  subtitle: profileSub,
                  storageLabel: profileStorage,
                  syncLabel: profileSync,
                  onTap: _rename,
                ),
                if (showSearch)
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
                    child: TextField(
                      autofocus: tabbed,
                      key: const Key('settings-search'),
                      controller: _search,
                      onChanged: (v) => setState(() => _query = v.trim()),
                      decoration: InputDecoration(
                        hintText: 'Search settings',
                        prefixIcon: const Icon(Icons.search_rounded),
                        suffixIcon: _query.isEmpty
                            ? null
                            : IconButton(
                                tooltip: 'Clear',
                                icon: const Icon(Icons.close_rounded),
                                onPressed: () => setState(() {
                                  _search.clear();
                                  _query = '';
                                }),
                              ),
                        filled: true,
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(99),
                          borderSide: BorderSide.none,
                        ),
                      ),
                    ),
                  ),
                if (_query.isNotEmpty) ...[
                  ..._matches(_query, biometricFlag),
                  if (_matches(_query, biometricFlag).isEmpty)
                    Padding(
                      key: const Key('settings-search-empty'),
                      padding: const EdgeInsets.all(32),
                      child: Text(
                        'No settings match "$_query"',
                        textAlign: TextAlign.center,
                        style: TextStyle(color: tokens.textSecondary),
                      ),
                    ),
                ] else if (tabbed)
                  ..._tabbed(tripId, biometricFlag)
                else ...[
                  // Option A: Editorial Passport List — clear section headers separating
                  // account-wide preferences from active trip shortcuts.
                  if (tripId != null && !tokens.horizon)
                    SettingsSection(title: 'This Trip', children: _tripRows(ref, tripId)),
                  SettingsSection(
                    title: 'Appearance',
                    children: [
                      ..._appearanceRows(ref),
                      SettingsTile(
                        key: const Key('settings-open-display'),
                        icon: Icons.palette_outlined,
                        title: 'More display options',
                        subtitle: 'Contrast, motion, sound, default currency',
                        onTap: () => _open('Display and sound', _displayRows),
                      ),
                    ],
                  ),
                  if (tokens.horizon) ...[
                    SettingsSection(
                      key: const Key('settings-me-card'),
                      title: 'Preferences',
                      children: [
                        // The Alerts tab is the inbox under Horizon, so only the preferences row stays here.
                        ..._notificationRows(ref).where((w) => w.key != const Key('settings-inbox')),
                        ..._displayRows(ref).where((w) => w.key == const Key('settings-currency')),
                        if (biometricFlag) ..._securityRows(ref),
                      ],
                    ),
                    SettingsSection(title: 'Data & Backup', children: _dataSectionRows(ref)),
                    if (tripId != null) SettingsSection(title: 'This Trip', children: _tripRows(ref, tripId)),
                  ] else ...[
                    SettingsSection(title: 'Notifications', children: _notificationRows(ref)),
                    if (biometricFlag) SettingsSection(title: 'Privacy and security', children: _securityRows(ref)),
                    SettingsSection(title: 'Data', children: _dataSectionRows(ref)),
                  ],
                  SettingsSection(
                    title: 'Help & About',
                    children: [
                      ..._helpRows(ref),
                      SettingsTile(
                        key: const Key('settings-open-about'),
                        icon: Icons.info_outline_rounded,
                        title: 'About & Legal',
                        subtitle: version == null
                            ? "What's new, privacy, terms"
                            : 'Version ${version.version} (${version.build})',
                        onTap: () => _open('About & Legal', _aboutRows),
                      ),
                    ],
                  ),
                ],
                if (!tabbed || _query.isNotEmpty)
                  SettingsSection(title: 'Account', children: [_signOutRow(), ..._accountRows(ref)]),
                Padding(
                  padding: const EdgeInsets.only(top: 20),
                  child: Text(
                    key: const Key('settings-version'),
                    version == null ? '' : 'Trip Tracker ${version.version} (${version.build})',
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 12, color: tokens.textMuted),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// A drilled-in settings page. [rows] runs inside a [Consumer] so switches repaint as they change.
class _SettingsPage extends StatelessWidget {
  const _SettingsPage({required this.title, required this.rows, super.key});

  final String title;
  final List<Widget> Function(WidgetRef r) rows;

  @override
  Widget build(BuildContext context) {
    return AppScaffold(
      backgroundColor: context.tokens.bgSurface,
      appBar: AppBar(title: Text(title)),
      body: Align(
        alignment: Alignment.topCenter,
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 640),
          child: Consumer(
            builder: (context, r, _) => ListView(padding: const EdgeInsets.only(bottom: 32), children: rows(r)),
          ),
        ),
      ),
    );
  }
}

void _showChangelog(BuildContext context) {
  AppSheet.show<void>(
    context: context,
    title: 'Release notes',
    builder: (ctx) => ConstrainedBox(
      constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(ctx).height * 0.7),
      child: ListView(
        key: const Key('changelog-list'),
        shrinkWrap: true,
        padding: const EdgeInsets.all(20),
        children: [
          BentoTile(
            tone: BentoTone.lilac,
            padding: const EdgeInsets.all(20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                BentoTile.eyebrow(ctx, BentoTone.lilac, "What's new"),
                const SizedBox(height: 6),
                Text(
                  changelogEntries.isEmpty ? '' : 'Version ${changelogEntries.first.version}',
                  style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          for (final e in changelogEntries) ...[
            Text('${e.version}  ·  ${e.date}', style: const TextStyle(fontWeight: FontWeight.w800)),
            for (final c in e.changes) Padding(padding: const EdgeInsets.only(top: 4), child: Text('• $c')),
            const SizedBox(height: 16),
          ],
        ],
      ),
    ),
  );
}
