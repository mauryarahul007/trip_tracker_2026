import 'package:flutter/material.dart';

import '../../../../core/platform/haptics.dart';
import '../../../../shared/theme/app_colors.dart';
import '../../../../shared/theme/app_tokens.dart';
import '../../../../shared/theme/app_typography.dart';
import '../../../../shared/widgets/app_avatar.dart';

/// Horizon trip Balances hero (flag `enableHorizonUi`):
/// - Classic Horizon (`calm == false`): "YOUR POSITION" in night-navy, signed green/red figure, 3-column stats.
/// - Calm Desk (`calm == true`, flag `enableWebCalmDesk`): night-green card, status eyebrow, unsigned centered figure
///   scaled safely for big amounts, counterparty `whoItems`, 2-column You paid / Your share + right-aligned Why pill,
///   primary Settle up CTA, freshness label, and transient settle receipt.
/// - Dynamic Progress Flow (`progressFlow == true`): Option 5 summary bento with settle ring + paid/share + avatars.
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
    this.whoTotal = '',
    this.settleLabel = '',
    this.onSettle,
    this.onWhy,
    this.updatedLabel = '',
    this.receipt = '',
    this.settledMessage,
    this.progressFlow = false,
    this.progressFraction = 0,
    this.crewNames = const [],
    this.crewAvatars = const [],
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

  /// Everyone in [whoItems] added up; shown when the line reads "Cara +1 more".
  final String whoTotal;

  /// Primary Settle up CTA label shown on open trips when you owe or are owed.
  final String settleLabel;
  final VoidCallback? onSettle;

  /// Opens the balance explainer sheet from the detail row.
  final VoidCallback? onWhy;

  /// Quiet "Updated …" freshness caption.
  final String updatedLabel;

  /// Transient settle receipt pill shown under the card body.
  final String receipt;

  /// When set, the big amount is replaced with this centered line (e.g. "You are settled").
  final String? settledMessage;

  /// Option 5 Dynamic Progress Flow summary bento.
  final bool progressFlow;

  /// 0..1 settle progress for the ring (1.0 when fully settled).
  final double progressFraction;

  /// Member names for the avatar strip under the bento.
  final List<String> crewNames;

  /// Optional Google/photo URLs aligned with [crewNames] (same index).
  final List<String?> crewAvatars;

  static const _paper = AppColors.calmPaper;
  static const _night = AppColors.calmNight;
  static const _owedTint = Color(0xFF9DDEBC);
  static const _oweTint = Color(0xFFFFB4A8);

  @override
  Widget build(BuildContext context) {
    return RepaintBoundary(
      child: progressFlow
          ? _buildProgressFlow(context)
          : calm
          ? _buildCalm(context)
          : _buildLegacy(context),
    );
  }

  Widget _buildProgressFlow(BuildContext context) {
    // Option 5 summary bento: big ring (tick + % + label) | status, bar, paid/share, avatar pill.
    // Teal-family hues from AppColors (tips 4/10); owe/owed stay sign-tinted coral/mint.
    final settled = settledMessage != null || (tone == 0 && progressFraction >= 0.995);
    final owe = !settled && tone < 0;
    final owed = !settled && tone > 0;
    final pct = (progressFraction.clamp(0.0, 1.0) * 100).round();
    final frac = progressFraction.clamp(0.0, 1.0);

    // Keep the Calm Passport night-green matte hero for every state (avoid harsh full-card red wash).
    final Color cardStart = settled ? AppColors.calmTealLight : AppColors.calmTeal;
    final Color cardMid = settled ? AppColors.calmTeal : const Color(0xFF0C5A50);
    final Color cardEnd = settled ? AppColors.calmNight : AppColors.calmNightDeep;
    final Color ringColor = settled
        ? const Color(0xFFB8EBD8)
        : owe
        ? const Color(0xFFFFB4A8)
        : const Color(0xFF9DE0D4);
    final labelMuted = _paper.withValues(alpha: 0.78);

    final statusLine = settled
        ? 'You are settled • All clear'
        : owe
        ? 'You owe${amount.isNotEmpty ? ' · $amount' : ''}'
        : owed
        ? 'Owed to you${amount.isNotEmpty ? ' · $amount' : ''}'
        : (eyebrow.isNotEmpty ? eyebrow : 'Trip balance');
    // The ring is how much of the trip's debt is paid back, whichever way you stand.
    const ringCaption = 'Settled';
    final crewCount = crewNames.length;
    final crewLabel = settled
        ? (crewCount <= 0 ? 'All settled' : 'All $crewCount settled')
        : owe
        ? (crewCount <= 0 ? 'Open balances' : '$crewCount open')
        : (crewCount <= 0 ? 'In progress' : '$crewCount members');

    final paid = detailItems.isNotEmpty ? detailItems.first : null;
    final share = detailItems.length > 1 ? detailItems[1] : null;

    Widget metric(({String label, String value}) item) {
      final label = item.label.endsWith(':') ? item.label.substring(0, item.label.length - 1) : item.label;
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label.toUpperCase(),
            style: TextStyle(
              fontFamily: AppTypography.fontMono,
              fontSize: 11.5,
              fontWeight: FontWeight.w700,
              letterSpacing: 0.8,
              color: labelMuted,
            ),
          ),
          const SizedBox(height: 3),
          FittedBox(
            fit: BoxFit.scaleDown,
            alignment: Alignment.centerLeft,
            child: Text(
              item.value,
              maxLines: 1,
              style: const TextStyle(
                fontFamily: AppTypography.fontMono,
                fontFeatures: AppTypography.tabularFigures,
                fontSize: 17,
                fontWeight: FontWeight.w800,
                letterSpacing: -0.4,
                height: 1.1,
                color: _paper,
              ),
            ),
          ),
        ],
      );
    }

    final shownCrew = crewNames.take(3).toList();
    final avatarStackWidth = shownCrew.isEmpty ? 0.0 : 24.0 + (shownCrew.length - 1) * 15.0;
    const ringSize = 96.0;

    final showInlineSettle = !settled && (whoItems.isNotEmpty || (settleLabel.isNotEmpty && onSettle != null));
    final firstWho = whoItems.isNotEmpty ? whoItems.first : null;
    final extraWho = whoItems.length > 1 ? whoItems.length - 1 : 0;

    return Padding(
      key: const Key('horizon-position'),
      padding: const EdgeInsets.only(bottom: 14),
      child: DecoratedBox(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(24),
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              cardStart.withValues(alpha: 0.92),
              cardMid.withValues(alpha: 0.88),
              cardEnd.withValues(alpha: 0.82),
            ],
            stops: const [0.0, 0.45, 1.0],
          ),
          border: Border.all(color: _paper.withValues(alpha: 0.22)),
          boxShadow: [BoxShadow(color: cardMid.withValues(alpha: 0.28), blurRadius: 18, offset: const Offset(0, 8))],
        ),
        child: Padding(
          padding: EdgeInsets.fromLTRB(16, 18, 16, showInlineSettle ? 12 : 18),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              ConstrainedBox(
                constraints: const BoxConstraints(minHeight: 120),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    SizedBox(
                      width: ringSize,
                      height: ringSize,
                      child: Stack(
                        alignment: Alignment.center,
                        children: [
                          SizedBox(
                            width: ringSize,
                            height: ringSize,
                            child: CircularProgressIndicator(
                              value: frac,
                              strokeWidth: 6.5,
                              backgroundColor: _paper.withValues(alpha: 0.2),
                              color: ringColor,
                              strokeCap: StrokeCap.round,
                            ),
                          ),
                          Padding(
                            padding: const EdgeInsets.all(14),
                            child: FittedBox(
                              fit: BoxFit.scaleDown,
                              child: Column(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  if (settled)
                                    Icon(Icons.check_rounded, size: 17, color: ringColor)
                                  else
                                    Icon(
                                      owe ? Icons.south_west_rounded : Icons.north_east_rounded,
                                      size: 15,
                                      color: ringColor,
                                    ),
                                  const SizedBox(height: 1),
                                  Text(
                                    '$pct%',
                                    key: const Key('horizon-position-progress'),
                                    style: const TextStyle(
                                      fontFamily: AppTypography.fontMono,
                                      fontFeatures: AppTypography.tabularFigures,
                                      fontSize: 21,
                                      fontWeight: FontWeight.w800,
                                      height: 1.05,
                                      color: _paper,
                                    ),
                                  ),
                                  Text(
                                    ringCaption,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      fontSize: 11,
                                      fontWeight: FontWeight.w700,
                                      color: _paper.withValues(alpha: 0.82),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 16),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          FittedBox(
                            fit: BoxFit.scaleDown,
                            alignment: Alignment.centerLeft,
                            child: Text(
                              statusLine,
                              key: const Key('horizon-position-settled'),
                              maxLines: 1,
                              style: const TextStyle(
                                fontFamily: AppTypography.fontBody,
                                fontSize: 15.5,
                                fontWeight: FontWeight.w700,
                                letterSpacing: -0.2,
                                color: _paper,
                              ),
                            ),
                          ),
                          if (paid != null || share != null) ...[
                            const SizedBox(height: 12),
                            IntrinsicHeight(
                              child: Row(
                                crossAxisAlignment: CrossAxisAlignment.stretch,
                                children: [
                                  if (paid != null) Expanded(child: metric(paid)),
                                  if (paid != null && share != null)
                                    Padding(
                                      padding: const EdgeInsets.symmetric(horizontal: 12),
                                      child: VerticalDivider(
                                        width: 1,
                                        thickness: 1,
                                        color: _paper.withValues(alpha: 0.2),
                                      ),
                                    ),
                                  if (share != null) Expanded(child: metric(share)),
                                ],
                              ),
                            ),
                          ],
                          if (crewNames.isNotEmpty) ...[
                            const SizedBox(height: 14),
                            Container(
                              padding: const EdgeInsets.fromLTRB(7, 5, 11, 5),
                              decoration: BoxDecoration(
                                color: _paper.withValues(alpha: 0.14),
                                borderRadius: BorderRadius.circular(99),
                                border: Border.all(color: _paper.withValues(alpha: 0.14)),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  SizedBox(
                                    width: avatarStackWidth,
                                    height: 24,
                                    child: Stack(
                                      clipBehavior: Clip.none,
                                      children: [
                                        for (final (i, name) in shownCrew.indexed)
                                          Positioned(
                                            left: i * 15.0,
                                            child: Container(
                                              decoration: BoxDecoration(
                                                shape: BoxShape.circle,
                                                border: Border.all(color: cardEnd.withValues(alpha: 0.85), width: 1.2),
                                              ),
                                              child: AppAvatar(
                                                name: name,
                                                avatarUrl: i < crewAvatars.length ? crewAvatars[i] : null,
                                                size: 24,
                                              ),
                                            ),
                                          ),
                                      ],
                                    ),
                                  ),
                                  const SizedBox(width: 7),
                                  Flexible(
                                    child: Text(
                                      crewLabel,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: TextStyle(
                                        fontSize: 12,
                                        fontWeight: FontWeight.w600,
                                        color: _paper.withValues(alpha: 0.92),
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              if (showInlineSettle) ...[
                const SizedBox(height: 12),
                Container(
                  padding: const EdgeInsets.only(top: 10),
                  decoration: BoxDecoration(
                    border: Border(top: BorderSide(color: _paper.withValues(alpha: 0.16))),
                  ),
                  child: Row(
                    children: [
                      if (firstWho != null)
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                '${firstWho.name}${extraWho > 0 ? ' +$extraWho more' : ''}',
                                key: const Key('horizon-hero-who'),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  fontFamily: AppTypography.fontBody,
                                  fontSize: 12.5,
                                  fontWeight: FontWeight.w600,
                                  color: _paper.withValues(alpha: 0.86),
                                ),
                              ),
                              Text(
                                extraWho > 0 && whoTotal.isNotEmpty ? whoTotal : firstWho.amount,
                                key: const Key('horizon-hero-who-amount'),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  fontFamily: AppTypography.fontMono,
                                  fontFeatures: AppTypography.tabularFigures,
                                  fontSize: 13.5,
                                  fontWeight: FontWeight.w700,
                                  color: owe ? _oweTint : _owedTint,
                                ),
                              ),
                            ],
                          ),
                        )
                      else
                        Expanded(
                          child: Text(
                            owe ? 'Open balance to pay' : 'Open balance to collect',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontFamily: AppTypography.fontBody,
                              fontSize: 12.5,
                              fontWeight: FontWeight.w600,
                              color: _paper.withValues(alpha: 0.8),
                            ),
                          ),
                        ),
                      if (settleLabel.isNotEmpty && onSettle != null) ...[
                        const SizedBox(width: 10),
                        FilledButton(
                          key: const Key('horizon-hero-settle'),
                          style: FilledButton.styleFrom(
                            backgroundColor: _paper,
                            foregroundColor: _night,
                            minimumSize: const Size(0, 48),
                            padding: const EdgeInsets.symmetric(horizontal: 18),
                            shape: const StadiumBorder(),
                            textStyle: const TextStyle(
                              fontFamily: AppTypography.fontBody,
                              fontSize: 13.5,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          onPressed: () {
                            AppHaptics.selection();
                            onSettle!();
                          },
                          child: Text(settleLabel),
                        ),
                      ],
                    ],
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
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
              if (eyebrow.isNotEmpty) ...[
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
              ],
              Center(
                child: settledMessage != null
                    ? Text(
                        settledMessage!,
                        key: const Key('horizon-position-settled'),
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          fontFamily: AppTypography.fontBody,
                          fontSize: 28,
                          fontWeight: FontWeight.w700,
                          letterSpacing: -0.4,
                          height: 1.15,
                          color: _paper,
                        ),
                      )
                    : FittedBox(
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
                            settledMessage ?? amount,
                            key: Key(settledMessage != null ? 'horizon-position-settled' : 'horizon-position-amount'),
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
