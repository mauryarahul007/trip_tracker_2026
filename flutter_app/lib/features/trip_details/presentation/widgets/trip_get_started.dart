import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/flags/compass_flags.dart';
import '../../../../core/format/money.dart';
import '../../../../core/platform/share_service.dart';
import '../../../../domain/logic/trip_utilities.dart' show buildCanonicalJoinLink;
import '../../../../l10n/l10n_ext.dart';
import '../../../../shared/theme/app_colors.dart';
import '../../../../shared/theme/app_tokens.dart';
import '../../../../shared/theme/app_typography.dart';
import '../../../../shared/theme/compass.dart';
import '../../../../shared/widgets/app_sheet.dart';
import '../../../expenses/application/expenses_providers.dart';
import '../../../expenses/presentation/widgets/add_expense_fab.dart' show startAddExpense;
import '../../../trips/presentation/widgets/share_trip_sheet.dart';
import '../../application/trip_nav.dart';

/// Flag `enableTripGetStarted`: what a trip with no expenses shows in place of an empty Summary or Expenses list.
const tripGetStartedFlag = 'enableTripGetStarted';

/// "Get this trip rolling": invite the group (share link, copy link, code and QR) and add the first expense.
class TripGetStarted extends ConsumerWidget {
  const TripGetStarted({required this.tripId, super.key});

  final String tripId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = context.tokens;
    final l10n = context.l10n;
    final trip = ref.watch(tripProvider(tripId)).value;
    final members = ref.watch(visibleMembersProvider(tripId)).length;
    final compass = ref.watch(compassFlagProvider((compassNavFlag, tripId)));
    final calmDesk = t.horizon && ref.watch(calmDeskProvider(tripId));
    final code = trip?.joinCode ?? '';
    final link = code.isEmpty ? '' : buildCanonicalJoinLink(code);
    final cur = trip?.baseCurrency ?? 'INR';

    Future<void> shareLink() =>
        ref.read(shareServiceProvider).share(l10n.inviteShareText(trip?.name ?? '', link, code), subject: trip?.name);

    Future<void> copyLink() async {
      await ref.read(shareServiceProvider).copy(link);
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(l10n.getStartedLinkCopied)));
      }
    }

    void openInviteSheet() => AppSheet.show<void>(
      context: context,
      title: l10n.inviteSheetTitle,
      builder: (_) => ShareTripSheet(tripId: tripId),
    );

    if (calmDesk) {
      const paper = AppColors.calmPaper;
      const night = AppColors.calmNight;
      final invited = members > 1;

      Widget quietStep(int num, bool done, String title, String subtitle, VoidCallback onTap, Key key) => InkWell(
        key: key,
        onTap: onTap,
        borderRadius: BorderRadius.circular(14),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
          decoration: BoxDecoration(
            color: t.bgSurface,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: t.borderColor),
          ),
          child: Row(
            children: [
              Container(
                width: 26,
                height: 26,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: done ? t.colorSuccess.withValues(alpha: 0.14) : t.bgSurfaceHover,
                  shape: BoxShape.circle,
                ),
                child: done
                    ? Icon(Icons.check_rounded, size: 15, color: t.colorSuccess)
                    : Text(
                        '$num',
                        style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: t.textSecondary),
                      ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: t.textPrimary),
                    ),
                    const SizedBox(height: 1),
                    Text(subtitle, style: TextStyle(fontSize: 12, color: t.textSecondary)),
                  ],
                ),
              ),
              Icon(Icons.chevron_right_rounded, size: 18, color: t.textMuted),
            ],
          ),
        ),
      );

      return ListView(
        key: const Key('trip-get-started'),
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 120),
        children: [
          RepaintBoundary(
            key: const Key('trip-start-calm'),
            child: Material(
              color: night,
              borderRadius: BorderRadius.circular(20),
              clipBehavior: Clip.antiAlias,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      'Nothing logged yet',
                      style: TextStyle(
                        fontFamily: AppTypography.fontBody,
                        fontSize: 15,
                        fontWeight: FontWeight.w600,
                        color: paper.withValues(alpha: 0.92),
                      ),
                    ),
                    const SizedBox(height: 8),
                    Center(
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        child: Text(
                          formatMoney(context, 0, cur),
                          key: const Key('trip-start-calm-amount'),
                          style: const TextStyle(
                            fontFamily: AppTypography.fontMono,
                            fontFeatures: AppTypography.tabularFigures,
                            fontSize: 36,
                            fontWeight: FontWeight.w700,
                            letterSpacing: -0.6,
                            height: 1.05,
                            color: paper,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    Container(
                      padding: const EdgeInsets.only(top: 12),
                      decoration: BoxDecoration(
                        border: Border(top: BorderSide(color: paper.withValues(alpha: 0.16))),
                      ),
                      child: Text(
                        'Add a shared cost to start the balance.',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontFamily: AppTypography.fontBody,
                          fontSize: 13,
                          fontWeight: FontWeight.w500,
                          color: paper.withValues(alpha: 0.72),
                        ),
                      ),
                    ),
                    const SizedBox(height: 14),
                    FilledButton(
                      key: const Key('started-add-expense'),
                      style: FilledButton.styleFrom(
                        backgroundColor: paper,
                        foregroundColor: night,
                        padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 16),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                        textStyle: const TextStyle(
                          fontFamily: AppTypography.fontBody,
                          fontSize: 15,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      onPressed: () => startAddExpense(context, ref, tripId),
                      child: Text(l10n.expAdd),
                    ),
                    const SizedBox(height: 6),
                    TextButton(
                      key: const Key('started-code-qr'),
                      style: TextButton.styleFrom(foregroundColor: paper.withValues(alpha: 0.84)),
                      onPressed: openInviteSheet,
                      child: const Text('Invite your group'),
                    ),
                  ],
                ),
              ),
            ),
          ),
          const SizedBox(height: 14),
          quietStep(
            1,
            invited,
            l10n.getStartedInviteTitle,
            invited ? l10n.getStartedInviteMany(members) : l10n.getStartedInviteSolo,
            link.isEmpty ? openInviteSheet : () => unawaited(shareLink()),
            const Key('started-share-link'),
          ),
          const SizedBox(height: 8),
          quietStep(
            2,
            false,
            l10n.getStartedFirstExpenseTitle,
            l10n.getStartedFirstExpenseBody,
            () => startAddExpense(context, ref, tripId),
            const Key('started-step-expense'),
          ),
        ],
      );
    }

    Widget step(IconData icon, String title, String body, List<Widget> actions) => DecoratedBox(
      decoration: BoxDecoration(
        color: t.bgSurface,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: t.borderColor),
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(color: t.primarySoft, borderRadius: BorderRadius.circular(14)),
                  child: Icon(icon, color: t.primaryAccent),
                ),
                const SizedBox(width: 12),
                Expanded(child: Text(title, style: Theme.of(context).textTheme.titleMedium)),
              ],
            ),
            const SizedBox(height: 8),
            Text(body, style: TextStyle(color: t.textSecondary)),
            const SizedBox(height: 12),
            Wrap(spacing: 8, runSpacing: 8, children: actions),
          ],
        ),
      ),
    );

    return ListView(
      key: const Key('trip-get-started'),
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 120),
      children: [
        Text(l10n.getStartedTitle, style: Theme.of(context).textTheme.headlineSmall),
        const SizedBox(height: 4),
        Text(l10n.getStartedBody, style: TextStyle(color: t.textSecondary)),
        const SizedBox(height: 16),
        step(
          Icons.group_add_outlined,
          l10n.getStartedInviteTitle,
          members <= 1 ? l10n.getStartedInviteSolo : l10n.getStartedInviteMany(members),
          [
            // One primary (Share), one secondary (Code and QR), Copy link as a quiet text action.
            FilledButton.icon(
              key: const Key('started-share-link'),
              onPressed: link.isEmpty ? null : shareLink,
              icon: const Icon(Icons.share_outlined),
              label: Text(l10n.getStartedShareLink),
            ),
            OutlinedButton.icon(
              key: const Key('started-code-qr'),
              onPressed: () => AppSheet.show<void>(
                context: context,
                title: l10n.inviteSheetTitle,
                builder: (_) => ShareTripSheet(tripId: tripId),
              ),
              icon: const Icon(Icons.qr_code_2_rounded),
              label: Text(l10n.getStartedCodeQr),
            ),
            TextButton.icon(
              key: const Key('started-copy-link'),
              onPressed: link.isEmpty ? null : copyLink,
              icon: const Icon(Icons.link_rounded),
              label: Text(l10n.inviteCopyLink),
            ),
          ],
        ),
        const SizedBox(height: 12),
        step(Icons.receipt_long_outlined, l10n.getStartedFirstExpenseTitle, l10n.getStartedFirstExpenseBody, [
          FilledButton.icon(
            key: const Key('started-add-expense'),
            style: compass ? FilledButton.styleFrom(backgroundColor: t.sun, foregroundColor: t.onSun) : null,
            onPressed: () => startAddExpense(context, ref, tripId),
            icon: const Icon(Icons.add_rounded),
            label: Text(l10n.expAdd),
          ),
        ]),
      ],
    );
  }
}
