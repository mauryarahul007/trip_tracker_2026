import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/auth_state.dart';
import '../../../../core/format/money.dart';
import '../../../../core/format/spoken_money.dart';
import '../../../../l10n/l10n_ext.dart';
import '../../../../domain/logic/expense_list_logic.dart';
import '../../../../domain/logic/trip_list_money.dart';
import '../../../../domain/models/expense.dart';
import '../../../../shared/theme/app_tokens.dart';
import '../../../../shared/theme/app_typography.dart';
import '../../../../shared/theme/compass.dart';
import '../../../../shared/widgets/rolling_money.dart';
import '../../../trip_details/application/trip_nav.dart';
import '../../application/expenses_providers.dart';

/// Compass Spend header: total spent, per person and the top category. No budget
/// bar: trips have no budget on this screen yet.
class CompassSpendSummary extends ConsumerWidget {
  const CompassSpendSummary({required this.tripId, super.key});

  final String tripId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = context.tokens;
    final trip = ref.watch(tripProvider(tripId)).value;
    final expenses = ref.watch(tripExpensesProvider(tripId)).value ?? const <Expense>[];
    if (trip == null) return const SizedBox.shrink();
    final totals = computeTotals(
      expenses.where((e) => e.deletedAt == null).toList(),
      visibleMemberCount: ref.watch(visibleMembersProvider(tripId)).length,
      categories: ref.watch(tripCategoriesProvider(tripId)),
    );
    final top = totals.top;
    String money(double v) => formatMoney(context, v, trip.baseCurrency);
    if (t.calm) {
      final live = expenses.where((e) => e.deletedAt == null).toList();
      final net = myTripNet(
        ref.watch(authStateProvider).userId,
        trip,
        ref.watch(tripMembersProvider(tripId)).value ?? const [],
        live,
        ref.watch(tripGroupsProvider(tripId)).value ?? const [],
      ).net;
      return _CalmHeroPair(
        tripId: tripId,
        spent: money(totals.totalSpent),
        perPerson: money(totals.averageCost),
        net: net,
        netText: net == null ? null : money(net.abs()),
        onSettle: () => context.go('/trip/$tripId/ledger'),
      );
    }
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 4),
      child: DecoratedBox(
        key: const Key('compass-spend-summary'),
        decoration: BoxDecoration(
          color: t.bgSurface,
          borderRadius: BorderRadius.circular(24),
          border: Border.all(color: t.borderColor),
          boxShadow: t.shadowSm,
        ),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'TOTAL SPENT',
                style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, letterSpacing: 1.1, color: t.textMuted),
              ),
              const SizedBox(height: 4),
              FittedBox(
                fit: BoxFit.scaleDown,
                alignment: Alignment.centerLeft,
                child: RollingMoneyText.fromFormatted(
                  key: const Key('compass-spend-number'),
                  formatted: money(totals.totalSpent),
                  fontSize: 38,
                  color: t.textPrimary,
                  memoryKey: 'spend-total-$tripId',
                ),
              ),
              const SizedBox(height: 10),
              Wrap(
                spacing: 8,
                runSpacing: 6,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  Text(
                    'Per person ${money(totals.averageCost)}',
                    style: AppTypography.monoNumber(fontSize: 12.5, color: t.textSecondary),
                  ),
                  if (top != null)
                    DecoratedBox(
                      decoration: BoxDecoration(color: t.sunSoft, borderRadius: BorderRadius.circular(99)),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                        child: Text(
                          '${top.name} ${top.percentage.round()}%',
                          // Plain sun on its soft tint is 4.0:1; pulled towards the text colour to pass at this size.
                          style: TextStyle(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w700,
                            color: Color.lerp(t.sun, t.textPrimary, 0.25),
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Calm Passport Spend header: a night-green "group spend" card beside your signed position, with Settle up.
class _CalmHeroPair extends StatelessWidget {
  const _CalmHeroPair({
    this.tripId,
    required this.spent,
    required this.perPerson,
    required this.net,
    required this.netText,
    required this.onSettle,
  });

  final String? tripId;
  final String spent;
  final String perPerson;
  final double? net;
  final String? netText;
  final VoidCallback onSettle;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final l10n = context.l10n;
    final settled = net != null && net!.abs() < 0.01;
    final owed = (net ?? 0) > 0;
    final label =
        (net == null
                ? l10n.summaryYou
                : settled
                ? l10n.summaryAllSettled
                : owed
                ? l10n.summaryYouGet
                : l10n.summaryYouOwe)
            .toUpperCase();
    final sign = settled || net == null ? '' : (owed ? '+ ' : '− ');
    final color = settled || net == null ? t.textPrimary : (owed ? t.colorSuccess : t.colorDanger);
    final tint = settled || net == null ? t.bgSurface : (owed ? t.tones.mint.bg : t.tones.peach.bg);
    const mono = TextStyle(
      fontFamily: AppTypography.fontMono,
      fontSize: 11,
      fontWeight: FontWeight.w600,
      letterSpacing: 1,
    );
    return Padding(
      key: const Key('compass-spend-summary'),
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 4),
      child: IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Expanded(
              flex: 11,
              child: DecoratedBox(
                decoration: BoxDecoration(color: context.tokens.heroMid, borderRadius: BorderRadius.circular(24)),
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        l10n.summaryGroupSpend.toUpperCase(),
                        style: mono.copyWith(color: context.tokens.mutedOnDark),
                      ),
                      const SizedBox(height: 6),
                      FittedBox(
                        fit: BoxFit.scaleDown,
                        alignment: Alignment.centerLeft,
                        child: RollingMoneyText.fromFormatted(
                          formatted: spent,
                          fontSize: 30,
                          color: Colors.white,
                          memoryKey: tripId != null ? 'calm-spent-$tripId' : null,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        l10n.summaryPerPerson(perPerson),
                        style: TextStyle(
                          fontSize: 12.5,
                          color: context.tokens.accentOnDark,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              flex: 9,
              child: Material(
                color: tint,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(24),
                  side: BorderSide(color: t.borderColor),
                ),
                child: InkWell(
                  key: const Key('calm-settle-up'),
                  borderRadius: BorderRadius.circular(24),
                  onTap: onSettle,
                  child: Semantics(
                    button: true,
                    label: net == null
                        ? null
                        : settled
                        ? l10n.a11yAllSettled
                        : owed
                        ? l10n.a11yYouGetBack(spokenMoney(netText ?? ''))
                        : l10n.a11yYouOwe(spokenMoney(netText ?? '')),
                    excludeSemantics: net != null,
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(label, style: mono.copyWith(color: color)),
                          const SizedBox(height: 6),
                          FittedBox(
                            fit: BoxFit.scaleDown,
                            alignment: Alignment.centerLeft,
                            child: net == null
                                ? Text('–', style: AppTypography.moneyDisplay(fontSize: 26, color: color))
                                : RollingMoneyText.fromFormatted(
                                    formatted: settled ? netText! : '$sign$netText',
                                    fontSize: 26,
                                    color: color,
                                    memoryKey: tripId != null ? 'calm-net-$tripId' : null,
                                  ),
                          ),
                          const SizedBox(height: 8),
                          Text(
                            '${l10n.summarySettleUp} →',
                            style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: color),
                          ),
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
  }
}
