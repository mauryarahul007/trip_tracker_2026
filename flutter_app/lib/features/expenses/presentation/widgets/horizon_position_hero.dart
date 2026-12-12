import 'package:flutter/material.dart';

import '../../../../shared/theme/app_colors.dart';
import '../../../../shared/theme/app_tokens.dart';
import '../../../../shared/theme/app_typography.dart';

/// Horizon trip Balances hero (flag `enableHorizonUi`):
/// - Classic Horizon (`calm == false`): "YOUR POSITION" in night-navy, signed green/red figure, 3-column stats.
/// - Calm Desk (`calm == true`, flag `enableWebCalmDesk`): night-green card, status eyebrow, unsigned centered figure
///   scaled safely for big amounts, counterparty `whoItems`, 2-column You paid / Your share + right-aligned Why pill,
///   primary Settle up CTA, freshness label, and transient settle receipt.
class HorizonPositionHero extends StatelessWidget {
  const HorizonPositionHero({
    super.key,
    required this.eyebrow,
    required this.amount,
    required this.caption,
    required this.tone,
    required this.stats,
    this.onTap,
    this.calm = false,
    this.detail = '',
    this.detailItems = const [],
    this.whoItems = const [],
    this.settleLabel = '',
    this.onSettle,
    this.onWhy,
    this.updatedLabel = '',
    this.receipt = '',
  });

  /// e.g. "YOUR POSITION" (legacy) or "Owed to you" / "You owe" / "You're settled" (calm).
  final String eyebrow;
  final String amount;
  final String caption;

  /// > 0 owed (green), < 0 owe (red), 0 neutral (white).
  final int tone;

  /// Up to three (label, value) cells under the amount (legacy Horizon mode).
  final List<(String, String)> stats;
  final VoidCallback? onTap;

  /// Calm desk unified hero layout (`enableWebCalmDesk`).
  final bool calm;

  /// Fallback single-line detail (e.g. "Spent on this trip ₹ 500.00.").
  final String detail;

  /// Structured 2-column metrics (e.g. You paid / Your share) above a hairline next to the Why pill.
  final List<({String label, String value})> detailItems;

  /// Up to three counterparty pairs ("Upama ₹ 166.67"), kept together so breaks only happen between people.
  final List<({String name, String amount})> whoItems;

  /// Primary Settle up CTA label shown on open trips when you owe or are owed.
  final String settleLabel;
  final VoidCallback? onSettle;

  /// Opens the balance explainer sheet from the detail row.
  final VoidCallback? onWhy;

  /// Quiet "Updated …" freshness caption.
  final String updatedLabel;

  /// Transient settle receipt pill shown under the card body.
  final String receipt;

  static const _paper = AppColors.calmPaper;
  static const _night = AppColors.calmNight;
  static const _owedTint = Color(0xFF9DDEBC);
  static const _oweTint = Color(0xFFFFB4A8);

  @override
  Widget build(BuildContext context) {
    return RepaintBoundary(child: calm ? _buildCalm(context) : _buildLegacy(context));
  }

  Widget _buildCalm(BuildContext context) {
    final eyebrowColor = tone > 0
        ? _owedTint
        : tone < 0
        ? _oweTint
        : _paper.withValues(alpha: 0.92);
    final hasDetailItems = detailItems.isNotEmpty;
    final hasDetail = hasDetailItems || detail.isNotEmpty;

    Widget buildDetailBody() {
      if (hasDetailItems) {
        return Row(
          children: [
            for (var i = 0; i < detailItems.length; i++) ...[
              if (i > 0) const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      detailItems[i].label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontFamily: AppTypography.fontBody,
                        fontSize: 11,
                        fontWeight: FontWeight.w500,
                        color: _paper.withValues(alpha: 0.62),
                      ),
                    ),
                    const SizedBox(height: 2),
                    FittedBox(
                      fit: BoxFit.scaleDown,
                      alignment: Alignment.center,
                      child: Text(
                        detailItems[i].value,
                        maxLines: 1,
                        style: TextStyle(
                          fontFamily: AppTypography.fontMono,
                          fontFeatures: AppTypography.tabularFigures,
                          fontSize: 13.5,
                          fontWeight: FontWeight.w700,
                          color: _paper.withValues(alpha: 0.94),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ],
        );
      }
      return Text(
        detail,
        textAlign: TextAlign.center,
        style: TextStyle(
          fontFamily: AppTypography.fontBody,
          fontSize: 13,
          fontWeight: FontWeight.w500,
          color: _paper.withValues(alpha: 0.72),
        ),
      );
    }

    Widget buildDetailSection() {
      final content = Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          Expanded(child: buildDetailBody()),
          if (onWhy != null) ...[
            const SizedBox(width: 10),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(999),
                border: Border.all(color: _paper.withValues(alpha: 0.28)),
              ),
              child: const Text(
                'Why',
                style: TextStyle(
                  fontFamily: AppTypography.fontBody,
                  fontSize: 11,
                  fontWeight: FontWeight.w600,
                  color: _paper,
                ),
              ),
            ),
          ],
        ],
      );

      final decorated = Container(
        margin: const EdgeInsets.only(top: 14),
        padding: const EdgeInsets.only(top: 12),
        decoration: BoxDecoration(
          border: Border(top: BorderSide(color: _paper.withValues(alpha: 0.16))),
        ),
        child: content,
      );

      if (onWhy != null) {
        return InkWell(
          key: const Key('horizon-position-why'),
          onTap: onWhy,
          borderRadius: BorderRadius.circular(10),
          child: decorated,
        );
      }
      return decorated;
    }

    return Padding(
      key: const Key('horizon-position'),
      padding: const EdgeInsets.only(bottom: 16),
      child: Material(
        color: _night,
        borderRadius: BorderRadius.circular(20),
        clipBehavior: Clip.antiAlias,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                eyebrow,
                key: const Key('horizon-position-eyebrow'),
                style: TextStyle(
                  fontFamily: AppTypography.fontBody,
                  fontSize: 15,
                  fontWeight: FontWeight.w600,
                  color: eyebrowColor,
                ),
              ),
              const SizedBox(height: 8),
              Center(
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Text(
                    amount,
                    key: const Key('horizon-position-amount'),
                    maxLines: 1,
                    style: const TextStyle(
                      fontFamily: AppTypography.fontMono,
                      fontFeatures: AppTypography.tabularFigures,
                      fontSize: 36,
                      fontWeight: FontWeight.w700,
                      letterSpacing: -0.6,
                      height: 1.05,
                      color: _paper,
                    ),
                  ),
                ),
              ),
              if (whoItems.isNotEmpty) ...[
                const SizedBox(height: 6),
                Wrap(
                  key: const Key('horizon-position-who'),
                  alignment: WrapAlignment.center,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  spacing: 6,
                  runSpacing: 2,
                  children: [
                    for (var i = 0; i < whoItems.length; i++)
                      Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          if (i > 0) ...[
                            Text(
                              '·',
                              style: TextStyle(
                                fontSize: 14,
                                fontWeight: FontWeight.w600,
                                color: _paper.withValues(alpha: 0.45),
                              ),
                            ),
                            const SizedBox(width: 6),
                          ],
                          Text(
                            '${whoItems[i].name} ',
                            style: TextStyle(
                              fontFamily: AppTypography.fontBody,
                              fontSize: 14,
                              fontWeight: FontWeight.w600,
                              color: _paper.withValues(alpha: 0.88),
                            ),
                          ),
                          Text(
                            whoItems[i].amount,
                            style: TextStyle(
                              fontFamily: AppTypography.fontMono,
                              fontFeatures: AppTypography.tabularFigures,
                              fontSize: 14,
                              fontWeight: FontWeight.w600,
                              color: _paper.withValues(alpha: 0.88),
                            ),
                          ),
                        ],
                      ),
                  ],
                ),
              ],
              if (hasDetail) buildDetailSection(),
              if (settleLabel.isNotEmpty && onSettle != null) ...[
                const SizedBox(height: 14),
                FilledButton(
                  key: const Key('horizon-position-settle'),
                  style: FilledButton.styleFrom(
                    backgroundColor: _paper,
                    foregroundColor: _night,
                    padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 16),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                    textStyle: const TextStyle(
                      fontFamily: AppTypography.fontBody,
                      fontSize: 15,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  onPressed: onSettle,
                  child: Text(settleLabel),
                ),
              ],
              if (updatedLabel.isNotEmpty) ...[
                const SizedBox(height: 10),
                Text(
                  updatedLabel,
                  key: const Key('horizon-position-updated'),
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    fontFamily: AppTypography.fontBody,
                    fontSize: 11,
                    fontWeight: FontWeight.w500,
                    color: _paper.withValues(alpha: 0.5),
                  ),
                ),
              ],
              if (receipt.isNotEmpty) ...[
                const SizedBox(height: 8),
                Container(
                  key: const Key('horizon-position-receipt'),
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                  decoration: BoxDecoration(
                    color: _owedTint.withValues(alpha: 0.16),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Text(
                    receipt,
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      fontFamily: AppTypography.fontBody,
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: _owedTint,
                    ),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildLegacy(BuildContext context) {
    final t = context.tokens;
    final color = tone > 0 ? t.owedOnDark : (tone < 0 ? t.oweOnDark : Colors.white);
    return Padding(
      key: const Key('horizon-position'),
      padding: const EdgeInsets.only(bottom: 16),
      child: Material(
        color: t.heroMid,
        borderRadius: BorderRadius.circular(20),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Ink(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [t.heroDeep, t.heroMid],
              ),
            ),
            child: Stack(
              children: [
                Positioned(
                  right: -50,
                  top: -60,
                  child: Container(
                    width: 190,
                    height: 190,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      gradient: RadialGradient(
                        colors: [t.accentOrange.withValues(alpha: 0.4), t.accentOrange.withValues(alpha: 0)],
                      ),
                    ),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(18, 16, 18, 18),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        eyebrow.toUpperCase(),
                        style: TextStyle(
                          fontFamily: AppTypography.fontMono,
                          fontSize: 11,
                          letterSpacing: 1.6,
                          fontWeight: FontWeight.w600,
                          color: t.mutedOnDark,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Wrap(
                        crossAxisAlignment: WrapCrossAlignment.end,
                        spacing: 8,
                        children: [
                          Text(
                            amount,
                            key: const Key('horizon-position-amount'),
                            style: TextStyle(
                              fontFamily: AppTypography.fontMono,
                              fontFeatures: AppTypography.tabularFigures,
                              fontSize: 38,
                              fontWeight: FontWeight.w700,
                              letterSpacing: -0.8,
                              color: color,
                            ),
                          ),
                          if (caption.isNotEmpty)
                            Padding(
                              padding: const EdgeInsets.only(bottom: 8),
                              child: Text(caption, style: TextStyle(fontSize: 13, color: t.mutedOnDark)),
                            ),
                        ],
                      ),
                      if (stats.isNotEmpty) ...[
                        const SizedBox(height: 14),
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            for (final (label, value) in stats)
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      label,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: TextStyle(fontSize: 12, color: t.mutedOnDark),
                                    ),
                                    const SizedBox(height: 2),
                                    FittedBox(
                                      fit: BoxFit.scaleDown,
                                      alignment: Alignment.centerLeft,
                                      child: Text(
                                        value,
                                        style: const TextStyle(
                                          fontFamily: AppTypography.fontMono,
                                          fontFeatures: AppTypography.tabularFigures,
                                          fontSize: 15,
                                          fontWeight: FontWeight.w700,
                                          color: Colors.white,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                          ],
                        ),
                      ],
                    ],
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
