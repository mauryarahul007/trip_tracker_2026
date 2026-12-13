import 'package:flutter/material.dart';

import '../../../../l10n/l10n_ext.dart';
import '../../../../shared/theme/app_tokens.dart';
import '../../../../shared/theme/app_typography.dart';
import '../../../../shared/widgets/app_avatar.dart';

/// Horizon trip Balances (flag `enableHorizonUi`): "Budget pace" card under the position hero. A warning pill with
/// the share used and the trip day, a bar, and what is left per day. Without a budget it offers to set one.
class HorizonBudgetPace extends StatelessWidget {
  const HorizonBudgetPace({
    super.key,
    required this.budget,
    required this.fraction,
    required this.pill,
    required this.caption,
    required this.warn,
    required this.onTap,
    this.quiet = false,
  });

  /// False shows the "Set a budget" prompt instead of the bar.
  final bool budget;

  /// 0..1 of the budget used.
  final double fraction;

  /// "81% used, day 4/7".
  final String pill;

  /// "₹11,380 left · about ₹3,790 a day".
  final String caption;

  /// Spending ahead of the days (or over budget): amber pill and bar.
  final bool warn;
  final VoidCallback onTap;

  /// Calm desk settled trip (`enableWebCalmDesk`): single quiet row without progress bar or caption.
  final bool quiet;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final l10n = context.l10n;
    final warnColor = t.colorWarning;
    final barColor = warn ? warnColor : t.primaryAccent;
    return Padding(
      padding: const EdgeInsets.only(bottom: 20),
      child: Material(
        color: t.bgSurface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: BorderSide(color: t.borderColor),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          key: const Key('horizon-budget-pace'),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        budget ? l10n.horizonBudgetPace : l10n.horizonSetBudget,
                        style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: t.textPrimary),
                      ),
                    ),
                    if (budget && pill.isNotEmpty) ...[
                      Container(
                        key: const Key('horizon-budget-pill'),
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                        decoration: BoxDecoration(
                          color: (warn ? warnColor : t.primaryAccent).withValues(alpha: 0.12),
                          borderRadius: BorderRadius.circular(99),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            if (warn) ...[
                              Icon(Icons.warning_amber_rounded, size: 14, color: warnColor),
                              const SizedBox(width: 4),
                            ],
                            Text(
                              pill,
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w700,
                                color: warn ? warnColor : t.primaryAccent,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 6),
                      Icon(Icons.edit_outlined, size: 16, color: t.textMuted),
                    ],
                    if (!budget) Icon(Icons.chevron_right_rounded, color: t.textMuted),
                  ],
                ),
                if (!quiet) ...[
                  if (budget) ...[
                    const SizedBox(height: 12),
                    ClipRRect(
                      borderRadius: BorderRadius.circular(99),
                      child: LinearProgressIndicator(
                        key: const Key('horizon-budget-bar'),
                        value: fraction.clamp(0.0, 1.0),
                        minHeight: 8,
                        color: barColor,
                        backgroundColor: t.bgSurfaceHover,
                      ),
                    ),
                    const SizedBox(height: 10),
                  ] else
                    const SizedBox(height: 4),
                  Text(caption, style: TextStyle(fontSize: 13, color: t.textSecondary)),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// One payment in the Horizon settle plan.
class HorizonPlanRow {
  const HorizonPlanRow({
    required this.fromName,
    required this.title,
    required this.subtitle,
    required this.amount,
    required this.sign,
    required this.onTap,
  });
  final String fromName;

  /// "Rohan → You".
  final String title;

  /// "Owes you", "You pay", "Not you".
  final String subtitle;
  final String amount;

  /// 1 money coming to you (green, "+"), -1 you pay (red, "−"), 0 not you (plain).
  final int sign;
  final VoidCallback onTap;
}

/// Horizon trip Balances: "Settle plan · N payments" with a Settle up link, then one row per payment.
class HorizonSettlePlan extends StatelessWidget {
  const HorizonSettlePlan({
    super.key,
    required this.rows,
    required this.onSettleUp,
    this.empty,
    this.simplifyDebts,
    this.onToggleSimplify,
  });
  final List<HorizonPlanRow> rows;
  final VoidCallback? onSettleUp;

  /// Shown instead of the rows when everyone is square.
  final Widget? empty;

  /// Calm desk (`enableWebCalmDesk`): quiet inline Simplified / Direct toggle in the Settle plan header.
  final bool? simplifyDebts;
  final ValueChanged<bool>? onToggleSimplify;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final l10n = context.l10n;
    return Padding(
      key: const Key('horizon-settle-plan'),
      padding: const EdgeInsets.only(bottom: 20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  l10n.horizonSettlePlan(rows.length),
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: t.textPrimary),
                ),
              ),
              if (rows.isNotEmpty && simplifyDebts != null && onToggleSimplify != null)
                Padding(
                  padding: const EdgeInsets.only(right: 4),
                  child: ActionChip(
                    key: const Key('horizon-simplify-toggle'),
                    visualDensity: VisualDensity.compact,
                    materialTapTargetSize: MaterialTapTargetSize.padded,
                    backgroundColor: t.bgSurface,
                    side: BorderSide(color: t.borderColor),
                    shape: const StadiumBorder(),
                    labelStyle: TextStyle(
                      fontFamily: AppTypography.fontBody,
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: t.textSecondary,
                    ),
                    label: Text(simplifyDebts! ? 'Simplified' : 'Direct'),
                    onPressed: () => onToggleSimplify!(!simplifyDebts!),
                  ),
                ),
              if (rows.isNotEmpty && onSettleUp != null)
                TextButton(
                  key: const Key('horizon-settle-up'),
                  style: TextButton.styleFrom(minimumSize: const Size(48, 48)),
                  onPressed: onSettleUp,
                  child: Text(
                    l10n.horizonSettleUp,
                    style: TextStyle(fontWeight: FontWeight.w700, color: t.primaryAccent),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 4),
          if (rows.isEmpty && empty != null)
            empty!
          else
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
                    if (i > 0) Divider(height: 1, indent: 64, endIndent: 16, color: t.borderColor),
                    InkWell(
                      key: Key('horizon-plan-$i'),
                      onTap: r.onTap,
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
                        child: Row(
                          children: [
                            AppAvatar(name: r.fromName, size: 40),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    r.title,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: t.textPrimary),
                                  ),
                                  Text(r.subtitle, style: TextStyle(fontSize: 12, color: t.textSecondary)),
                                ],
                              ),
                            ),
                            Text(
                              '${r.sign > 0
                                  ? '+'
                                  : r.sign < 0
                                  ? '−'
                                  : ''}${r.amount}',
                              style: TextStyle(
                                fontFamily: AppTypography.fontMono,
                                fontFeatures: AppTypography.tabularFigures,
                                fontSize: 15,
                                fontWeight: FontWeight.w700,
                                color: r.sign > 0
                                    ? t.colorSuccess
                                    : r.sign < 0
                                    ? t.colorDanger
                                    : t.textSecondary,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ],
              ),
            ),
        ],
      ),
    );
  }
}

/// Option 5 glance tiles: Total Spend → analytics, Settlements → scroll to list.
class HorizonHomeGlanceTiles extends StatelessWidget {
  const HorizonHomeGlanceTiles({
    super.key,
    required this.numbersValue,
    required this.expenseCount,
    required this.sharePercent,
    required this.categoryFractions,
    required this.categoryColors,
    required this.settlementsValue,
    required this.settledCount,
    required this.settled,
    required this.crewNames,
    required this.crewAvatars,
    required this.onNumbers,
    required this.onSettlements,
  });

  final String numbersValue;
  final int expenseCount;
  /// Your share of total spend, 0–100. Null hides the share fragment.
  final double? sharePercent;
  final List<double> categoryFractions;
  final List<Color> categoryColors;
  final String settlementsValue;
  final int settledCount;
  final bool settled;
  final List<String> crewNames;
  final List<String?> crewAvatars;
  final VoidCallback onNumbers;
  final VoidCallback onSettlements;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final mint = t.tones[BentoTone.mint];
    final ink = mint.accent;
    final tileBg = Color.alphaBlend(mint.bg.withValues(alpha: 0.72), t.bgSurface);

    Widget iconBadge(IconData icon) => Container(
      width: 28,
      height: 28,
      decoration: BoxDecoration(color: ink.withValues(alpha: 0.14), shape: BoxShape.circle),
      child: Icon(icon, size: 15, color: ink),
    );

    Widget amount(String value) => FittedBox(
      fit: BoxFit.scaleDown,
      alignment: Alignment.centerLeft,
      child: Text(
        value,
        maxLines: 1,
        style: TextStyle(
          fontFamily: AppTypography.fontMono,
          fontFeatures: AppTypography.tabularFigures,
          fontSize: 20,
          fontWeight: FontWeight.w800,
          letterSpacing: -0.5,
          color: t.textPrimary,
        ),
      ),
    );

    Widget categoryBar() {
      final segments = <(double, Color)>[
        for (var i = 0; i < categoryFractions.length; i++)
          if (categoryFractions[i] > 0.001)
            (categoryFractions[i], i < categoryColors.length ? categoryColors[i] : ink),
      ];
      return Container(
        height: 8,
        decoration: BoxDecoration(
          color: ink.withValues(alpha: 0.12),
          borderRadius: BorderRadius.circular(99),
        ),
        clipBehavior: Clip.antiAlias,
        child: segments.isEmpty
            ? null
            : Row(
                children: [
                  for (final (frac, color) in segments)
                    Flexible(
                      flex: (frac * 1000).round().clamp(1, 1000),
                      child: ColoredBox(color: color, child: const SizedBox.expand()),
                    ),
                ],
              ),
      );
    }

    Widget avatarStack() {
      final names = crewNames.take(3).toList();
      if (names.isEmpty) return const SizedBox.shrink();
      const size = 22.0;
      const overlap = 14.0;
      return SizedBox(
        width: size + (names.length - 1) * overlap,
        height: size,
        child: Stack(
          clipBehavior: Clip.none,
          children: [
            for (final (i, name) in names.indexed)
              Positioned(
                left: i * overlap,
                child: Container(
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    border: Border.all(color: tileBg, width: 1.5),
                  ),
                  child: AppAvatar(
                    name: name,
                    avatarUrl: i < crewAvatars.length ? crewAvatars[i] : null,
                    size: size,
                  ),
                ),
              ),
          ],
        ),
      );
    }

    final spendMeta = StringBuffer(expenseCount == 1 ? '1 expense' : '$expenseCount expenses');
    if (sharePercent != null) {
      spendMeta.write(' • Your share: ${sharePercent!.toStringAsFixed(1)}%');
    }

    final settlePill = settledCount <= 0
        ? (settled ? 'All settled • View list ↓' : 'Settle now ↓')
        : settledCount == 1
        ? '1 settled up • View list ↓'
        : '$settledCount settled up • View list ↓';

    Widget card({required Key key, required VoidCallback onTap, required Widget child}) {
      return Material(
        color: tileBg,
        elevation: 0,
        shadowColor: Colors.transparent,
        surfaceTintColor: Colors.transparent,
        clipBehavior: Clip.antiAlias,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: BorderSide(color: ink.withValues(alpha: 0.18)),
        ),
        child: InkWell(
          key: key,
          onTap: onTap,
          child: Padding(padding: const EdgeInsets.fromLTRB(14, 13, 12, 13), child: child),
        ),
      );
    }

    return Padding(
      padding: const EdgeInsets.only(top: 2, bottom: 16),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 560),
          child: IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Expanded(
                  child: card(
                    key: const Key('open-trip-numbers'),
                    onTap: onNumbers,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Row(
                          children: [
                            iconBadge(Icons.trending_up_rounded),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                'Total Spend',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: t.textPrimary),
                              ),
                            ),
                            Container(
                              padding: const EdgeInsets.fromLTRB(9, 4, 6, 4),
                              decoration: BoxDecoration(
                                color: t.bgSurface.withValues(alpha: 0.72),
                                borderRadius: BorderRadius.circular(99),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Text(
                                    'Analytics',
                                    style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: t.textSecondary),
                                  ),
                                  Icon(Icons.chevron_right_rounded, size: 14, color: t.textSecondary),
                                ],
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        amount(numbersValue),
                        const SizedBox(height: 12),
                        categoryBar(),
                        const SizedBox(height: 8),
                        Text(
                          spendMeta.toString(),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: t.textMuted),
                        ),
                        const Spacer(),
                      ],
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: card(
                    key: const Key('open-trip-settlements'),
                    onTap: onSettlements,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Row(
                          children: [
                            iconBadge(Icons.handshake_outlined),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                'Settlements',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: t.textPrimary),
                              ),
                            ),
                            Icon(Icons.chevron_right_rounded, size: 18, color: t.textMuted),
                          ],
                        ),
                        const SizedBox(height: 12),
                        amount(settlementsValue),
                        const Spacer(),
                        Row(
                          children: [
                            if (crewNames.isNotEmpty) ...[avatarStack(), const SizedBox(width: 8)],
                            Flexible(
                              child: Container(
                                padding: const EdgeInsets.fromLTRB(8, 5, 9, 5),
                                decoration: BoxDecoration(
                                  color: t.colorSuccess.withValues(alpha: 0.12),
                                  borderRadius: BorderRadius.circular(99),
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Icon(Icons.check_circle_rounded, size: 13, color: t.colorSuccess),
                                    const SizedBox(width: 4),
                                    Flexible(
                                      child: Text(
                                        settlePill,
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: TextStyle(
                                          fontSize: 11,
                                          fontWeight: FontWeight.w700,
                                          color: t.colorSuccess,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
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
