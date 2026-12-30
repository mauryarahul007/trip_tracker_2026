import 'dart:math' as math;
import 'dart:ui' show lerpDouble;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/connectivity_provider.dart';
import '../../../../core/platform/motion.dart';
import '../../../../data/providers.dart';
import '../../../trips/application/sync_wording.dart';
import '../../../trips/application/trips_providers.dart' show SyncStatus, syncStatusProvider;
import '../../../../domain/logic/expense_list_logic.dart' show isActualExpense;
import '../../../../domain/logic/trip_status.dart';
import '../../../../domain/logic/trip_utilities.dart' show formatDateRange;
import '../../../../domain/models/expense.dart';
import '../../../../domain/models/trip.dart';
import '../../../../l10n/app_localizations.dart';
import '../../../../shared/theme/app_icons.dart';
import '../../../../shared/theme/app_tokens.dart';
import '../../../../shared/theme/app_typography.dart';
import '../../../../shared/widgets/app_avatar.dart';
import '../../../expenses/application/expenses_providers.dart' show tripExpensesProvider, visibleMembersProvider;
import '../../../expenses/application/money_providers.dart' show allTripsProvider;

/// Floating squeezable header for the active trip dashboard.
/// Parity with web `.trip-dashboard-header` in `src/App.tsx` and `src/index.css`.
///
/// When the content sheet is peeked (showing the photo/map gap), the header expands
/// with high-contrast text, dates, and status pill over the backdrop.
/// When the sheet is swiped up to full screen, the header smoothly squeezes into a
/// compact sticky glass bar, without removing ANY action button or menu item.
class TripDashboardHeader extends ConsumerWidget {
  final Trip? trip;
  final ValueNotifier<double> progressNotifier;
  final VoidCallback onBack;
  final List<Widget> actions;
  final String tab;
  final VoidCallback? onTitleTap;

  const TripDashboardHeader({
    super.key,
    required this.trip,
    required this.progressNotifier,
    required this.onBack,
    required this.actions,
    required this.tab,
    this.onTitleTap,
  });

  /// Height of the title row. The Horizon title has two lines, so it grows with the phone's text size.
  static double rowHeight(BuildContext context) =>
      context.tokens.horizon ? math.max(52, 6 + MediaQuery.textScalerOf(context).scale(1) * 41) : 52;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = context.tokens;
    final backTooltip = AppLocalizations.of(context)?.actionBack ?? 'Back';
    final safeTop = MediaQuery.paddingOf(context).top;

    return ValueListenableBuilder<double>(
      valueListenable: progressNotifier,
      builder: (context, progress, _) {
        // progress: 0.0 = peeked (map visible), 1.0 = full screen
        final clampedProgress = progress.clamp(0.0, 1.0);
        final isSqueezed = clampedProgress > 0.85;

        // Background color & gradient interpolation
        final bgOpacity = clampedProgress;
        final subRowHeight = lerpDouble(26.0, 0.0, clampedProgress)!;
        final subRowOpacity = (1.0 - clampedProgress * 1.8).clamp(0.0, 1.0);

        final titleFontSize = lerpDouble(20.0, 16.5, clampedProgress)!;
        final titleColor = Color.lerp(Colors.white, t.textPrimary, clampedProgress)!;
        final iconColor = Color.lerp(Colors.white, t.textPrimary, clampedProgress)!;

        // Trip status
        final now = DateTime.now();
        final status = trip != null
            ? tripStatus(trip!.startDate, trip!.endDate, now)
            : const TripStatus(TripPhase.active);

        final statusColor = switch (status.phase) {
          TripPhase.active => context.tokens.primaryAccent,
          TripPhase.upcoming => const Color(0xFFF0AE5C),
          TripPhase.ended => Colors.white70,
          TripPhase.unknown => Colors.white70,
        };

        final statusLabel = switch (status.phase) {
          TripPhase.active => 'Active',
          TripPhase.upcoming => 'Upcoming',
          TripPhase.ended => 'Completed',
          TripPhase.unknown => '',
        };

        final dateText = (trip != null && trip!.startDate.isNotEmpty)
            ? formatDateRange(trip!.startDate, trip!.endDate)
            : '';

        final crew = ref.watch(visibleMembersProvider(trip?.id ?? ''));
        final counts = (
          ref.watch(visibleMembersProvider(trip?.id ?? '')).length,
          [
            for (final e in ref.watch(tripExpensesProvider(trip?.id ?? '')).value ?? const <Expense>[])
              if (isActualExpense(e) && e.deletedAt == null) e,
          ].length,
        );

        final meta = [
          if (dateText.isNotEmpty) dateText,
          '${counts.$1} member${counts.$1 == 1 ? '' : 's'}',
          '${counts.$2} expense${counts.$2 == 1 ? '' : 's'}',
        ].join('  ·  ');

        // Horizon (enableHorizonUi): "Day 4 of 7 · Goa" under the trip name.
        final horizonSub = [
          if (status.phase == TripPhase.active && status.totalDays > 0)
            'Day ${status.dayNumber} of ${status.totalDays}'
          else if (dateText.isNotEmpty)
            dateText,
          if ((trip?.destination ?? '').trim().isNotEmpty) trip!.destination!.trim(),
        ].join(' · ');

        final actionsOn = ref.watch(flagProvider(('enableTripHeaderActions', trip?.id))).value ?? true;
        final allTrips = ref.watch(allTripsProvider).value ?? const <Trip>[];
        final others = [
          for (final x in allTrips)
            if (!x.archived) x,
        ];
        final canSwitch = others.length > 1 && others.any((x) => x.id == trip?.id);
        final showArrow = actionsOn || canSwitch;

        // Quiet single-line sync pill in the header subtitle row under Calm Teal.
        final l10n = AppLocalizations.of(context);
        final SyncWording? quietSync = t.horizon && t.calmTeal && l10n != null
            ? syncWording(
                l10n,
                online: ref.watch(isOnlineProvider).value ?? true,
                status: ref.watch(syncStatusProvider).value ?? const SyncStatus(),
              )
            : null;

        final Key? titleActionKey = actionsOn
            ? const Key('trip-title-actions')
            : canSwitch
            ? const Key('trip-switcher')
            : null;

        // Horizon: solid page colour, no border/shadow — sheet runs underneath so the join stays seamless.
        return Material(
          color: t.horizon ? t.bgPage : t.bgPage.withValues(alpha: bgOpacity),
          elevation: 0,
          shadowColor: Colors.transparent,
          surfaceTintColor: Colors.transparent,
          child: Container(
            decoration: BoxDecoration(
              border: t.horizon
                  ? null
                  : Border(
                      bottom: BorderSide(
                        color: isSqueezed ? t.textSecondary.withValues(alpha: 0.15) : Colors.transparent,
                        width: 1.0,
                      ),
                    ),
              gradient: t.horizon || clampedProgress >= 0.9
                  ? null
                  : LinearGradient(
                      begin: Alignment.topCenter,
                      end: Alignment.bottomCenter,
                      colors: [
                        Colors.black.withValues(alpha: 0.65 * (1.0 - clampedProgress)),
                        Colors.black.withValues(alpha: 0.25 * (1.0 - clampedProgress)),
                        Colors.transparent,
                      ],
                    ),
            ),
            padding: EdgeInsets.fromLTRB(8, safeTop + 4, 8, 4),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                // Top Row (Always visible): Back Button + Title + Actions
                SizedBox(
                  height: rowHeight(context),
                  child: t.horizon
                      ? Row(
                          children: [
                            IconButton(
                              tooltip: backTooltip,
                              icon: Icon(AppIcons.back, size: 20, color: iconColor),
                              onPressed: onBack,
                            ),
                            Expanded(
                              child: KeyedSubtree(
                                key: const Key('trip-title'),
                                child: titleActionKey != null
                                    ? InkWell(
                                        key: titleActionKey,
                                        onTap: onTitleTap,
                                        borderRadius: BorderRadius.circular(8),
                                        child: Padding(
                                          padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 2),
                                          child: _HorizonTitle(
                                            name: trip?.name ?? '',
                                            subtitle: horizonSub,
                                            color: titleColor,
                                            crewNames: tab == 'ledger' && t.calmTeal
                                                ? const []
                                                : [for (final m in crew) m.name],
                                            quietSync: quietSync,
                                          ),
                                        ),
                                      )
                                    : Padding(
                                        padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 2),
                                        child: _HorizonTitle(
                                          name: trip?.name ?? '',
                                          subtitle: horizonSub,
                                          color: titleColor,
                                          crewNames: tab == 'ledger' && t.calmTeal
                                              ? const []
                                              : [for (final m in crew) m.name],
                                          quietSync: quietSync,
                                        ),
                                      ),
                              ),
                            ),
                            Theme(
                              data: Theme.of(context).copyWith(iconTheme: IconThemeData(color: iconColor, size: 20)),
                              child: Row(mainAxisSize: MainAxisSize.min, children: actions),
                            ),
                          ],
                        )
                      : AppBar(
                          // The header already pads for the status bar; AppBar adding it again pushed the title row under the sheet.
                          primary: false,
                          backgroundColor: Colors.transparent,
                          forceMaterialTransparency: true,
                          elevation: 0,
                          scrolledUnderElevation: 0,
                          shadowColor: Colors.transparent,
                          surfaceTintColor: Colors.transparent,
                          shape: const Border(),
                          toolbarHeight: 52,
                          automaticallyImplyLeading: false,
                          leading: IconButton(
                            tooltip: backTooltip,
                            icon: Icon(AppIcons.back, size: 20, color: iconColor),
                            onPressed: onBack,
                          ),
                          titleSpacing: 0,
                          title: KeyedSubtree(
                            key: const Key('trip-title'),
                            child: ConstrainedBox(
                              constraints: BoxConstraints(minHeight: t.horizon ? 40 : 48),
                              child: titleActionKey != null
                                  ? InkWell(
                                      key: titleActionKey,
                                      onTap: onTitleTap,
                                      borderRadius: BorderRadius.circular(8),
                                      child: Padding(
                                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
                                        child: Row(
                                          mainAxisSize: MainAxisSize.min,
                                          children: [
                                            Flexible(
                                              child: t.horizon
                                                  ? _HorizonTitle(
                                                      name: trip?.name ?? '',
                                                      subtitle: horizonSub,
                                                      color: titleColor,
                                                      crewNames: tab == 'ledger' && t.calmTeal
                                                          ? const []
                                                          : [for (final m in crew) m.name],
                                                    )
                                                  : AppMotion.hero(
                                                      context: context,
                                                      tag: 'trip-title-${trip?.id ?? ""}',
                                                      child: Material(
                                                        type: MaterialType.transparency,
                                                        child: Text(
                                                          trip?.name ?? '',
                                                          maxLines: 1,
                                                          overflow: TextOverflow.ellipsis,
                                                          style:
                                                              AppTypography.tripTitle(
                                                                color: titleColor,
                                                                fontSize: titleFontSize,
                                                              ).copyWith(
                                                                shadows: clampedProgress < 0.5
                                                                    ? [
                                                                        Shadow(
                                                                          color: Colors.black.withValues(alpha: 0.6),
                                                                          blurRadius: 4,
                                                                          offset: const Offset(0, 1),
                                                                        ),
                                                                      ]
                                                                    : null,
                                                              ),
                                                        ),
                                                      ),
                                                    ),
                                            ),
                                            if (showArrow && !t.horizon) ...[
                                              const SizedBox(width: 4),
                                              Icon(
                                                Icons.expand_more_rounded,
                                                size: 20,
                                                color: iconColor.withValues(alpha: 0.8),
                                              ),
                                            ],
                                          ],
                                        ),
                                      ),
                                    )
                                  : Padding(
                                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
                                      child: Row(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          Flexible(
                                            child: AppMotion.hero(
                                              context: context,
                                              tag: 'trip-title-${trip?.id ?? ""}',
                                              child: Material(
                                                type: MaterialType.transparency,
                                                child: Text(
                                                  trip?.name ?? '',
                                                  maxLines: 1,
                                                  overflow: TextOverflow.ellipsis,
                                                  style: AppTypography.tripTitle(
                                                    color: titleColor,
                                                    fontSize: titleFontSize,
                                                  ),
                                                ),
                                              ),
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                            ),
                          ),
                          actions: [
                            Theme(
                              data: Theme.of(context).copyWith(iconTheme: IconThemeData(color: iconColor, size: 20)),
                              child: Row(mainAxisSize: MainAxisSize.min, children: actions),
                            ),
                          ],
                        ),
                ),

                // Bottom Row (Squeezable Metadata): Dates + Counts + Status Badge (non-Horizon only)
                if (actionsOn && !t.horizon)
                  ClipRect(
                    child: SizedBox(
                      height: subRowHeight,
                      child: OverflowBox(
                        minHeight: 0,
                        maxHeight: 26,
                        alignment: Alignment.centerLeft,
                        child: Opacity(
                          opacity: subRowOpacity,
                          child: Padding(
                            padding: const EdgeInsets.only(left: 48, right: 16),
                            child: Row(
                              children: [
                                Container(
                                  key: const Key('trip-status-dot'),
                                  width: 7,
                                  height: 7,
                                  decoration: BoxDecoration(color: statusColor, shape: BoxShape.circle),
                                ),
                                const SizedBox(width: 6),
                                Flexible(
                                  child: Text(
                                    meta,
                                    key: const Key('trip-meta'),
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w600,
                                      color: clampedProgress < 0.5 ? Colors.white70 : t.textSecondary,
                                    ),
                                  ),
                                ),
                                if (!isSqueezed && statusLabel.isNotEmpty) ...[
                                  const SizedBox(width: 8),
                                  Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                    decoration: BoxDecoration(
                                      color: statusColor.withValues(alpha: 0.22),
                                      borderRadius: BorderRadius.circular(4),
                                    ),
                                    child: Text(
                                      statusLabel,
                                      style: TextStyle(
                                        fontSize: 10,
                                        fontWeight: FontWeight.w700,
                                        color: clampedProgress < 0.5 ? Colors.white : statusColor,
                                      ),
                                    ),
                                  ),
                                ],
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        );
      },
    );
  }
}

/// Up to three overlapping member avatars, then a "+N" chip (Horizon trip header).
/// Horizon trip title: the name with a small "Day 4 of 7 · Goa" line under it.
class _HorizonTitle extends StatelessWidget {
  const _HorizonTitle({
    required this.name,
    required this.subtitle,
    required this.color,
    required this.crewNames,
    this.quietSync,
  });
  final String name;
  final String subtitle;
  final Color color;
  final List<String> crewNames;
  final SyncWording? quietSync;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final syncColor = switch (quietSync?.tone) {
      SyncTone.problem => t.colorDanger,
      SyncTone.busy => t.colorWarning,
      SyncTone.calm || null => t.colorSuccess,
    };
    return Column(
      key: const Key('trip-title-horizon'),
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          name,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: AppTypography.tripTitle(color: color, fontSize: 17),
        ),
        if (subtitle.isNotEmpty || crewNames.length > 1 || quietSync != null)
          Row(
            children: [
              if (subtitle.isNotEmpty)
                Expanded(
                  child: Text(
                    subtitle,
                    key: const Key('trip-title-subtitle'),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontFamily: AppTypography.fontBody,
                      fontSize: 11,
                      fontWeight: FontWeight.w500,
                      letterSpacing: 0,
                      color: Color.lerp(color, t.textSecondary, 0.6),
                    ),
                  ),
                )
              else
                const Spacer(),
              if (quietSync != null && crewNames.length <= 1) ...[
                const SizedBox(width: 6),
                Flexible(
                  flex: 0,
                  child: Container(
                    key: const Key('trip-header-sync-pill'),
                    padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 1),
                    decoration: BoxDecoration(
                      color: t.bgSurface,
                      borderRadius: BorderRadius.circular(99),
                      border: Border.all(color: t.borderColor),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Container(
                          width: 6,
                          height: 6,
                          margin: const EdgeInsets.only(right: 4),
                          decoration: BoxDecoration(color: syncColor, shape: BoxShape.circle),
                        ),
                        ConstrainedBox(
                          constraints: const BoxConstraints(maxWidth: 108),
                          child: Text(
                            quietSync!.text,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontFamily: AppTypography.fontBody,
                              fontSize: 10.5,
                              height: 1.15,
                              fontWeight: FontWeight.w600,
                              color: t.textSecondary,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
              if (crewNames.length > 1) _AvatarStack(names: crewNames),
            ],
          ),
      ],
    );
  }
}

class _AvatarStack extends StatelessWidget {
  const _AvatarStack({required this.names});
  final List<String> names;

  @override
  Widget build(BuildContext context) {
    const size = 18.0, step = 12.0;
    final shown = names.take(2).toList();
    final extra = names.length - shown.length;
    final count = shown.length + (extra > 0 ? 1 : 0);
    final t = context.tokens;
    return Semantics(
      label: '${names.length} people',
      excludeSemantics: true,
      child: SizedBox(
        key: const Key('trip-header-avatars'),
        width: size + step * (count - 1),
        height: size,
        child: Stack(
          children: [
            for (final (i, n) in shown.indexed)
              Positioned(
                left: step * i,
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    border: Border.all(color: t.bgPage, width: 1.5),
                  ),
                  child: AppAvatar(name: n, size: size - 3),
                ),
              ),
            if (extra > 0)
              Positioned(
                left: step * shown.length,
                child: Container(
                  width: size,
                  height: size,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: t.bgSurfaceHover,
                    border: Border.all(color: t.bgPage, width: 1.5),
                  ),
                  child: Text(
                    '+$extra',
                    style: TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: t.textPrimary),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
