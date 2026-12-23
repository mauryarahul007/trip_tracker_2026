import '../../notifications/application/notification_prefs_providers.dart';
import '../../../domain/models/expense.dart';
import 'widgets/edit_trip_sheet.dart';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../app/auth_state.dart';
import '../../../core/platform/haptics.dart';
import '../../../domain/logic/trip_utilities.dart' show formatDateRange;
import '../../../l10n/l10n_ext.dart';
import '../../../shared/theme/app_icons.dart';
import '../../../shared/theme/app_tokens.dart';
import '../../../shared/widgets/app_sheet.dart';
import '../../../shared/widgets/skeleton_loader.dart';
import '../../expenses/application/expenses_providers.dart';
import '../../expenses/presentation/trip_tools_sheet.dart';
import '../../travel/presentation/live_location_share_modal.dart';
import '../../trips/presentation/widgets/share_trip_sheet.dart';
import '../application/trip_nav.dart';
import '../domain/trip_tabs.dart';

enum _HubHaptic { selection, medium, light }

class _HubRow {
  const _HubRow(
    this.key,
    this.icon,
    this.title,
    this.subtitle,
    this.onTap, {
    this.hapticType = _HubHaptic.selection,
  });

  final String key;
  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;
  final _HubHaptic hapticType;
}

/// The trip page: identity, people, this-trip tools, and your alerts.
/// Daily work stays on Home / Itinerary / Checklist / Chat. App settings stay on Me.
class TripHubScreen extends ConsumerWidget {
  const TripHubScreen({required this.tripId, super.key});

  final String tripId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = context.l10n;
    final t = context.tokens;
    final trip = ref.watch(tripProvider(tripId)).value;
    if (trip == null) return const SkeletonPage(shape: SkeletonShape.list);
    final members = ref.watch(tripMembersProvider(tripId)).value?.length ?? 0;
    final dock = ref.watch(dockTabsProvider(tripId));
    final notesEnabled = ref.watch(visibleTabsProvider(tripId)).contains(TripNavTab.notes);
    final showPlans = notesEnabled && !dock.contains(TripNavTab.notes);
    final receipts = (ref.watch(tripExpensesProvider(tripId)).value ?? const <Expense>[])
        .where((e) => (e.receiptImage ?? e.receiptPath ?? '').isNotEmpty)
        .length;
    final receiptsFact = receipts == 0 ? 'Photos on expenses' : '$receipts receipt${receipts == 1 ? '' : 's'}';
    final muted = ref.watch(tripMutedProvider(tripId)).value ?? false;
    final dates = trip.startDate.isEmpty ? '' : formatDateRange(trip.startDate, trip.endDate);
    final identity = [
      if (dates.isNotEmpty) dates,
      if ((trip.destination ?? '').isNotEmpty) trip.destination!,
      '$members traveler${members == 1 ? '' : 's'}',
    ].join(' · ');

    void live() {
      final user = ref.read(authStateProvider).user;
      LiveLocationShareModal.show(
        context,
        tripId: tripId,
        memberId: ref.read(myMemberIdProvider(tripId)) ?? '',
        userId: user?.id ?? '',
      );
    }

    void openSettings() => context.push('/trip/$tripId/settings');

    final people = <_HubRow>[
      _HubRow(
        'hub-people',
        AppIcons.members,
        l10n.navMembers,
        '$members traveler${members == 1 ? '' : 's'}',
        () => context.go('/trip/$tripId/members'),
      ),
      _HubRow(
        'hub-invite',
        AppIcons.share,
        'Invite',
        trip.joinCode.isEmpty ? 'Code, link, QR' : 'Code ${trip.joinCode}',
        () {
          AppSheet.show<void>(
            context: context,
            title: l10n.inviteSheetTitle,
            builder: (_) => ShareTripSheet(tripId: tripId),
          );
        },
        hapticType: _HubHaptic.medium,
      ),
    ];

    final thisTrip = <_HubRow>[
      _HubRow(
        'hub-edit',
        Icons.edit_outlined,
        'Edit details',
        'Name, dates, destination',
        () {
          AppSheet.show<bool>(
            context: context,
            title: 'Edit Trip',
            builder: (_) => EditTripSheet(tripId: tripId),
          );
        },
        hapticType: _HubHaptic.medium,
      ),
      if (showPlans)
        _HubRow(
          'hub-plans',
          Icons.confirmation_number_outlined,
          'Plans',
          'Checklist, notes, passes',
          () => context.go('/trip/$tripId/notes'),
        ),
      _HubRow(
        'hub-receipts',
        Icons.receipt_long_outlined,
        l10n.receiptsTitle,
        receiptsFact,
        () => context.push('/trip/$tripId/receipts'),
      ),
      _HubRow(
        'hub-insights',
        Icons.bar_chart_rounded,
        l10n.horizonHubInsights,
        l10n.horizonHubInsightsSub,
        () => context.push('/trip/$tripId/insights'),
      ),
      _HubRow(
        'hub-settings',
        AppIcons.settings,
        'Money rules',
        'Currency, split, freeze',
        openSettings,
      ),
    ];

    final you = <_HubRow>[
      _HubRow(
        'hub-mute',
        muted ? Icons.notifications_off_outlined : Icons.notifications_none_rounded,
        muted ? 'Unmute alerts' : 'Mute alerts',
        muted ? 'Silenced on this phone' : 'Silence this trip',
        () async {
          await ref.read(notificationPrefsRepositoryProvider).setTripMuted(tripId, !muted);
          ref.invalidate(tripMutedProvider(tripId));
        },
        hapticType: _HubHaptic.light,
      ),
      _HubRow(
        'hub-live',
        AppIcons.location,
        'Live location',
        'Share where you are',
        live,
        hapticType: _HubHaptic.medium,
      ),
    ];

    final more = <_HubRow>[
      _HubRow(
        'hub-tools',
        Icons.build_circle_outlined,
        'Tools',
        'Export, import, wrapped',
        () {
          AppSheet.show<void>(
            context: context,
            builder: (_) => TripToolsSheet(tripId: tripId),
          );
        },
        hapticType: _HubHaptic.medium,
      ),
      _HubRow(
        'hub-manage',
        Icons.inventory_2_outlined,
        'Close, archive, delete',
        'Owner actions for this trip',
        openSettings,
      ),
      _HubRow(
        'hub-home',
        Icons.home_outlined,
        'All trips',
        'Back to your trips',
        () => context.go('/'),
      ),
    ];

    void trigger(_HubRow row) {
      switch (row.hapticType) {
        case _HubHaptic.selection:
          AppHaptics.selection();
        case _HubHaptic.medium:
          AppHaptics.medium();
        case _HubHaptic.light:
          AppHaptics.light();
      }
      row.onTap();
    }

    Widget section(String label, List<_HubRow> rows, {Key? key}) {
      if (rows.isEmpty) return const SizedBox.shrink();
      return Padding(
        key: key,
        padding: const EdgeInsets.only(top: 18),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(4, 0, 4, 8),
              child: Text(
                label,
                style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: t.textSecondary, letterSpacing: 0.2),
              ),
            ),
            Material(
              color: t.bgSurface,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(18),
                side: BorderSide(color: t.borderColor),
              ),
              clipBehavior: Clip.antiAlias,
              child: Column(
                children: [
                  for (final (i, r) in rows.indexed) ...[
                    if (i > 0) Divider(height: 1, indent: 64, color: t.borderColor),
                    ListTile(
                      key: Key(r.key),
                      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
                      leading: Container(
                        width: 36,
                        height: 36,
                        decoration: BoxDecoration(color: t.bgSurfaceHover, borderRadius: BorderRadius.circular(10)),
                        child: Icon(r.icon, size: 20, color: t.textSecondary),
                      ),
                      title: Text(
                        r.title,
                        style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: t.textPrimary),
                      ),
                      subtitle: Text(r.subtitle, style: TextStyle(fontSize: 12, color: t.textSecondary)),
                      trailing: Icon(Icons.chevron_right_rounded, color: t.textMuted),
                      onTap: () => trigger(r),
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
      );
    }

    return ListView(
      key: const Key('trip-hub'),
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 120),
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(4, 4, 4, 0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                trip.name,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: Theme.of(context).textTheme.headlineSmall,
              ),
              const SizedBox(height: 4),
              Text(identity, style: TextStyle(color: t.textSecondary, fontSize: 13)),
            ],
          ),
        ),
        section('People', people),
        section('This trip', thisTrip),
        section('You', you),
        section('More', more, key: const Key('hub-more')),
      ],
    );
  }
}
