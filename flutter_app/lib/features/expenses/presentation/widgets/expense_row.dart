import 'package:flutter/material.dart';

import '../../../../core/format/money.dart';
import '../../../../domain/logic/category_color.dart';
import '../../../../shared/theme/category_icons.dart';
import '../../../../domain/logic/currency.dart';
import '../../../../domain/logic/expense_list_logic.dart';
import '../../../../domain/logic/refunds.dart';
import '../../../../domain/models/category.dart';
import '../../../../domain/models/expense.dart';
import '../../../../domain/models/member.dart';
import '../../../../domain/models/trip.dart';
import '../../../../l10n/app_localizations.dart';
import '../../../../l10n/l10n_ext.dart';
import '../../../../shared/theme/app_tokens.dart';
import '../../../../shared/theme/app_typography.dart';
import '../../../../shared/widgets/app_avatar.dart';
import '../../../../shared/widgets/receipt_card.dart';
import 'settle_ticket.dart' show TicketBarcode;

/// One expense line, same information as the web row: category tile, title with
/// state badges, amount (tap the currency chip to flip foreign/base), payer ->
/// split avatars, "your share", and the "needs review" warning.
class ExpenseRow extends StatefulWidget {
  const ExpenseRow({
    required this.expense,
    required this.trip,
    required this.members,
    required this.categories,
    required this.myMemberId,
    required this.onTap,
    this.compact = false,
    this.colorRings = false,
    this.tidy = false,
    this.vectorIcons = false,
    this.isDirty = false,
    this.isConflict = false,
    this.onRetrySync,
    this.refunded = false,
    this.onSettle,
    this.settleLabel,
    this.groupFirst,
    this.groupLast,
    super.key,
  });

  final Expense expense;
  final Trip trip;
  final Map<String, Member> members;
  final List<Category> categories;
  final String? myMemberId;
  final VoidCallback onTap;
  final bool compact;
  final bool colorRings;

  /// Flat list tile instead of the boarding-receipt card (enableTidyExpenses).
  final bool tidy;

  /// Material icons for known categories (flag `enableCategoryVectorIcons`); emoji / tag icon otherwise.
  final bool vectorIcons;
  final bool isDirty;
  final bool isConflict;

  /// Set when this row's change is stuck (flag `enableRowSyncRetry`): shows a red mark that calls it.
  final VoidCallback? onRetrySync;

  /// This expense has at least one refund recorded against it: shows a small Refunded mark.
  final bool refunded;

  /// Quiet Settle shortcut (flag `enableSettleFromSpend`); set only when money is still open on this expense's pair.
  final VoidCallback? onSettle;
  final String? settleLabel;

  /// Horizon (enableHorizonUi): the row is one slice of a day card. [groupFirst] rounds the top corners,
  /// [groupLast] the bottom ones; rows after the first get a divider. Null = a standalone card.
  final bool? groupFirst;
  final bool? groupLast;

  @override
  State<ExpenseRow> createState() => _ExpenseRowState();
}

class _ExpenseRowState extends State<ExpenseRow> {
  bool _showForeign = false;

  Widget _badge(IconData icon, Color color, String label) => Tooltip(
    message: label,
    child: Semantics(
      label: label,
      child: Icon(icon, size: 14, color: color),
    ),
  );

  /// Conflict, stuck (tap to retry), or pending-sync mark; nothing when the row is in sync.
  Widget _syncBadge(AppTokens tokens, AppLocalizations l10n) {
    if (widget.isConflict) return _badge(Icons.error_outline_rounded, tokens.colorDanger, l10n.rowConflict);
    if (widget.onRetrySync != null) {
      return InkResponse(
        key: const Key('row-sync-retry'),
        onTap: widget.onRetrySync,
        radius: 16,
        child: _badge(Icons.sync_problem_rounded, tokens.colorDanger, l10n.rowSyncFailed),
      );
    }
    if (tokens.horizon) {
      // Horizon: a small butter "Queued" pill, so offline adds read as waiting, not broken.
      final tone = tokens.tones.butter;
      return Semantics(
        label: l10n.rowSyncPending,
        child: Container(
          key: const Key('row-queued'),
          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
          decoration: BoxDecoration(color: tone.bg, borderRadius: BorderRadius.circular(999)),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.cloud_upload_outlined, size: 11, color: tone.accent),
              // Large text: the icon alone, so the expense name keeps the room.
              if (MediaQuery.textScalerOf(context).scale(1) < 1.25) ...[
                const SizedBox(width: 3),
                Text(
                  l10n.horizonQueued,
                  style: TextStyle(
                    fontFamily: AppTypography.fontBody,
                    fontSize: 10.5,
                    fontWeight: FontWeight.w700,
                    color: tone.accent,
                  ),
                ),
              ],
            ],
          ),
        ),
      );
    }
    return _badge(Icons.sync_rounded, tokens.textMuted, l10n.rowSyncPending);
  }

  bool get _isRefund => isRefund(widget.expense);

  /// Refund rows read as money coming back: minus sign, success colour.
  String _money(BuildContext context, double amount, String code) =>
      _isRefund ? '−${formatMoney(context, amount, code)}' : formatMoney(context, amount, code);

  Color _amountColor(AppTokens tokens) => _isRefund ? tokens.colorSuccess : tokens.textPrimary;

  /// "Back to X" for a refund, else "Paid by X" / "N payers".
  String _who(AppLocalizations l10n, List<String>? payers, Member? payer) {
    final name = payer?.name ?? l10n.rowRemovedMember;
    if (_isRefund) return l10n.rowRefundTo(name);
    return payers != null ? l10n.rowPayers(payers.length) : l10n.rowPaidBy(name);
  }

  bool get _hasSyncMark => widget.isConflict || widget.onRetrySync != null || widget.isDirty;

  /// Boarding-receipt layout (non-compact): category icon, "Paid by X · Split with N", amount,
  /// then a perforated footer with the personal-share pill and a micro barcode.
  /// Horizon Spend row line: "you owe ₹1,250" in red, "you lent ₹840" in green, or a muted "not involved".
  /// Null when I come out even on the expense, or when I am not a member of the trip.
  Widget? _horizonImpact(BuildContext context, Expense e, String base) {
    final me = widget.myMemberId;
    if (me == null || !isActualExpense(e)) return null;
    final l10n = context.l10n;
    final t = context.tokens;
    final impact = rowImpact(e, me);
    final (String text, Color color) = !impact.involved
        ? (l10n.horizonRowNotInvolved, t.textMuted)
        : impact.net > 0.005
        ? (l10n.horizonRowYouLent(formatMoney(context, impact.net, base)), t.colorSuccess)
        : impact.net < -0.005
        ? (l10n.horizonRowYouOwe(formatMoney(context, -impact.net, base)), t.colorDanger)
        : ('', t.textMuted);
    if (text.isEmpty) return null;
    return Padding(
      padding: const EdgeInsets.only(top: 2),
      child: Text(
        text,
        key: const Key('row-impact'),
        style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: color),
      ),
    );
  }

  Widget _receipt(
    BuildContext context,
    ExpenseReview review,
    Color accent,
    Category? cat,
    double shownAmount,
    String shownCode,
    bool isForeign,
    bool showingForeign,
    double? myShare,
    List<String>? payers,
    Member? payer,
  ) {
    final l10n = context.l10n;
    final tokens = context.tokens;
    final e = widget.expense;
    final base = widget.trip.baseCurrency;
    final teal = tokens.primaryAccent;
    final iAmPayer = widget.myMemberId != null && payers == null && e.paidBy == widget.myMemberId;
    final getBack = iAmPayer && e.splitMemberIds.any((id) => id != widget.myMemberId)
        ? e.amount - (e.resolvedShares[widget.myMemberId] ?? 0)
        : null;
    final shareText = myShare != null ? l10n.rowYourShare(formatMoney(context, myShare, base)) : null;
    final backText = getBack != null && getBack > 0.01 ? l10n.rowGetBack(formatMoney(context, getBack, base)) : null;
    final pill = (shareText != null && backText != null) ? '$shareText · $backText' : (backText ?? shareText);
    final who = _who(l10n, payers, payer);
    final sub = !_isRefund && e.splitMemberIds.length > 1
        ? '$who · ${l10n.rowSplitWith(e.splitMemberIds.length)}'
        : who;
    final glow = review.needsReview ? tokens.colorWarning : accent;
    return Semantics(
      container: true,
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          borderRadius: BorderRadius.circular(16),
          onTap: widget.onTap,
          child: ReceiptCard(
            body: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    Container(
                      width: 42,
                      height: 42,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: glow.withValues(alpha: 0.14),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: glow.withValues(alpha: 0.5), width: widget.colorRings ? 2 : 1),
                      ),
                      child: categoryGlyph(cat, 20, glow, vector: widget.vectorIcons),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Flexible(
                                child: Text(
                                  e.title,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(
                                    fontSize: 15,
                                    fontWeight: FontWeight.w700,
                                    color: tokens.textPrimary,
                                  ),
                                ),
                              ),
                              const SizedBox(width: 5),
                              ..._badges(l10n, tokens, e),
                            ],
                          ),
                          const SizedBox(height: 2),
                          Text(
                            sub,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(fontSize: 12, color: tokens.textSecondary),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          _money(context, shownAmount, shownCode),
                          key: const Key('row-amount'),
                          style: AppTypography.moneyDisplay(
                            fontSize: 17,
                            color: _amountColor(tokens),
                          ).copyWith(fontWeight: FontWeight.w800, letterSpacing: -0.3),
                        ),
                        if (isForeign) _currencyToggle(tokens, l10n, e, base, showingForeign),
                      ],
                    ),
                  ],
                ),
                if (review.needsReview) ...[
                  const SizedBox(height: 6),
                  Text(
                    review.message!,
                    key: const Key('row-review'),
                    style: TextStyle(fontSize: 12, color: tokens.colorWarning, height: 1.3),
                  ),
                ],
                if (widget.onSettle != null) _settleAction(tokens),
              ],
            ),
            footer: pill == null
                ? null
                : Row(
                    children: [
                      Expanded(
                        child: Text(
                          pill,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: teal),
                        ),
                      ),
                      if (backText == null) SizedBox(width: 72, child: TicketBarcode(seed: e.id, height: 18)),
                    ],
                  ),
          ),
        ),
      ),
    );
  }

  /// Flat list tile: category tile, title and who-paid line, amount with your share (or what you get back) under it.
  Widget _tidy(
    BuildContext context,
    ExpenseReview review,
    Color accent,
    Category? cat,
    double shownAmount,
    String shownCode,
    bool isForeign,
    bool showingForeign,
    double? myShare,
    List<String>? payers,
    Member? payer,
  ) {
    final l10n = context.l10n;
    final tokens = context.tokens;
    final e = widget.expense;
    final base = widget.trip.baseCurrency;
    final iAmPayer = widget.myMemberId != null && payers == null && e.paidBy == widget.myMemberId;
    final getBack = iAmPayer && e.splitMemberIds.any((id) => id != widget.myMemberId)
        ? e.amount - (e.resolvedShares[widget.myMemberId] ?? 0)
        : null;
    final who = _who(l10n, payers, payer);
    final sub = !_isRefund && e.splitMemberIds.length > 1
        ? '$who · ${l10n.rowSplitWith(e.splitMemberIds.length)}'
        : who;
    final hasBack = getBack != null && getBack > 0.01;
    final shareLine = myShare != null ? l10n.rowYourShare(formatMoney(context, myShare, base)) : null;
    final backLine = hasBack ? l10n.rowGetBack(formatMoney(context, getBack, base)) : null;
    final calmTint = tokens.horizon ? categoryTileTint(tokens, id: e.category, name: cat?.name) : null;
    final Color tileBg = review.needsReview
        ? tokens.colorWarning.withValues(alpha: 0.14)
        : (calmTint?.bg ?? accent.withValues(alpha: 0.12));
    final Color tileFg = review.needsReview ? tokens.colorWarning : (calmTint?.accent ?? accent);
    final grouped = tokens.horizon && widget.groupFirst != null;
    const r = Radius.circular(18);
    return Semantics(
      container: true,
      child: Material(
        color: tokens.bgSurface,
        shape: grouped
            ? RoundedRectangleBorder(
                borderRadius: BorderRadius.vertical(
                  top: widget.groupFirst! ? r : Radius.zero,
                  bottom: widget.groupLast! ? r : Radius.zero,
                ),
              )
            : RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(tokens.radiusMd),
                side: BorderSide(color: review.needsReview ? tokens.colorWarning : tokens.borderColor),
              ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: widget.onTap,
          child: Padding(
            padding: grouped ? const EdgeInsets.fromLTRB(14, 0, 14, 0) : const EdgeInsets.fromLTRB(12, 12, 14, 12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (grouped && !widget.groupFirst!) Divider(height: 1, indent: 52, color: tokens.borderColor),
                if (grouped) const SizedBox(height: 12),
                Row(
                  children: [
                    Container(
                      width: 40,
                      height: 40,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: tileBg,
                        borderRadius: BorderRadius.circular(12),
                        border: widget.colorRings && !tokens.horizon ? Border.all(color: tileFg, width: 1.5) : null,
                      ),
                      child: categoryGlyph(cat, 19, tileFg, vector: widget.vectorIcons),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Flexible(
                                child: Text(
                                  e.title,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(
                                    fontSize: 15,
                                    fontWeight: FontWeight.w600,
                                    color: tokens.textPrimary,
                                  ),
                                ),
                              ),
                              const SizedBox(width: 5),
                              ..._badges(l10n, tokens, e),
                            ],
                          ),
                          const SizedBox(height: 2),
                          Text(
                            sub,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(fontSize: 12.5, color: tokens.textSecondary),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    // Long amounts at large text shrink here instead of squeezing the title out.
                    ConstrainedBox(
                      constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * 0.44),
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        alignment: Alignment.centerRight,
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: [
                            Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text(
                                  _money(context, shownAmount, shownCode),
                                  key: const Key('row-amount'),
                                  style: AppTypography.moneyDisplay(
                                    fontSize: 16,
                                    color: _amountColor(tokens),
                                  ).copyWith(fontWeight: FontWeight.w700, letterSpacing: -0.2),
                                ),
                                if (isForeign) _currencyToggle(tokens, l10n, e, base, showingForeign),
                              ],
                            ),
                            if (tokens.horizon && !_isRefund)
                              ?_horizonImpact(context, e, base)
                            else ...[
                              if (shareLine != null)
                                Padding(
                                  padding: const EdgeInsets.only(top: 2),
                                  child: Text(shareLine, style: TextStyle(fontSize: 12, color: tokens.textMuted)),
                                ),
                              if (backLine != null)
                                Text(
                                  backLine,
                                  style: TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w600,
                                    color: tokens.colorSuccess,
                                  ),
                                ),
                            ],
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
                if (review.needsReview) ...[
                  const SizedBox(height: 8),
                  Text(
                    review.message!,
                    key: const Key('row-review'),
                    style: TextStyle(fontSize: 12, color: tokens.colorWarning, height: 1.3),
                  ),
                ],
                if (widget.onSettle != null && !tokens.horizon) _settleAction(tokens),
                if (grouped) const SizedBox(height: 12),
              ],
            ),
          ),
        ),
      ),
    );
  }

  /// Quiet text action under the row; opens the settle sheet for the open payment on this expense's pair.
  Widget _settleAction(AppTokens tokens) => Align(
    alignment: Alignment.centerRight,
    child: TextButton(
      key: Key('settle-from-spend-${widget.expense.id}'),
      onPressed: widget.onSettle,
      style: TextButton.styleFrom(
        minimumSize: const Size(48, 48),
        padding: const EdgeInsets.symmetric(horizontal: 8),
        foregroundColor: tokens.primaryAccent,
        textStyle: const TextStyle(fontFamily: AppTypography.fontBody, fontSize: 13, fontWeight: FontWeight.w700),
      ),
      child: Text(widget.settleLabel ?? context.l10n.ledSettle),
    ),
  );

  List<Widget> _badges(AppLocalizations l10n, AppTokens tokens, Expense e) => [
    if (_isRefund) const Padding(padding: EdgeInsets.only(right: 4), child: RefundChip()),
    if (widget.refunded && !_isRefund) _refundedBadge(tokens, l10n),
    if (e.receiptPath != null || e.receiptImage != null)
      _badge(Icons.photo_camera_outlined, tokens.textMuted, l10n.rowReceipt),
    if (e.disputedAt != null)
      _badge(
        Icons.flag_outlined,
        tokens.colorWarning,
        e.disputeNote?.isNotEmpty == true ? l10n.detailDisputedBy(e.disputeNote!) : l10n.rowDisputed,
      ),
    if (e.excludeFromTotals) _badge(Icons.person_outline_rounded, tokens.textMuted, l10n.rowPersonal),
    if (e.approvalStatus == 'pending_approval')
      _badge(Icons.schedule_rounded, tokens.colorWarning, l10n.rowPendingApprovalTip),
    if (_hasSyncMark) _syncBadge(tokens, l10n),
  ];

  Widget _refundedBadge(AppTokens tokens, AppLocalizations l10n) => KeyedSubtree(
    key: const Key('row-refunded-badge'),
    child: _badge(Icons.undo_rounded, tokens.colorSuccess, l10n.rowRefunded),
  );

  Widget _currencyToggle(AppTokens tokens, AppLocalizations l10n, Expense e, String base, bool showingForeign) =>
      Padding(
        padding: const EdgeInsets.only(left: 4),
        child: Semantics(
          button: true,
          label: l10n.rowSwitchCurrency(base, e.currency),
          child: InkWell(
            key: const Key('row-currency-toggle'),
            borderRadius: BorderRadius.circular(8),
            onTap: () => setState(() => _showForeign = !_showForeign),
            child: Container(
              constraints: const BoxConstraints(minHeight: 28, minWidth: 28),
              alignment: Alignment.center,
              padding: const EdgeInsets.symmetric(horizontal: 6),
              decoration: BoxDecoration(
                color: showingForeign ? tokens.primaryAccent : Colors.transparent,
                border: Border.all(color: tokens.borderColor),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Text(
                showingForeign ? e.currency : '⇄ ${e.currency}',
                style: TextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.w700,
                  color: showingForeign ? Colors.white : tokens.textMuted,
                ),
              ),
            ),
          ),
        ),
      );

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final tokens = context.tokens;
    final e = widget.expense;
    final trip = widget.trip;
    final review = reviewExpense(trip, e);
    final cat = widget.categories.where((c) => c.id == e.category).firstOrNull;
    final accent = review.needsReview ? tokens.colorWarning : Color(categoryColorArgb(e.category));
    final base = trip.baseCurrency;
    final isForeign =
        e.currency.isNotEmpty && base.isNotEmpty && e.currency.trim().toUpperCase() != base.trim().toUpperCase();
    final showingForeign = isForeign && _showForeign;
    final shownAmount = showingForeign ? convertCurrency(e.amount, base, e.currency).convertedAmount : e.amount;
    final shownCode = showingForeign ? e.currency : base;
    final myShare = myShareToShow(e, widget.myMemberId);

    final payers = e.paidByShares != null && e.paidByShares!.length > 1 ? e.paidByShares!.keys.toList() : null;
    final payer = widget.members[e.paidBy];
    final split = e.splitMemberIds;
    final visibleSplit = split.take(4).toList();
    final overflow = split.length - visibleSplit.length;

    Widget avatar(String? id, {double size = 22}) {
      final m = id == null ? null : widget.members[id];
      return Opacity(
        opacity: m == null ? 0.45 : 1,
        child: AppAvatar(name: m?.name ?? '?', size: size),
      );
    }

    if (!widget.compact) {
      return (widget.tidy ? _tidy : _receipt)(
        context,
        review,
        accent,
        cat,
        shownAmount,
        shownCode,
        isForeign,
        showingForeign,
        myShare,
        payers,
        payer,
      );
    }

    final vPad = widget.compact ? 7.0 : 12.0;

    return Semantics(
      container: true,
      child: Material(
        color: review.needsReview ? tokens.colorWarning.withValues(alpha: 0.07) : Colors.transparent,
        child: InkWell(
          onTap: widget.onTap,
          child: Container(
            constraints: BoxConstraints(minHeight: widget.compact ? 48 : 64),
            padding: EdgeInsets.fromLTRB(12, vPad, 14, vPad),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    Container(
                      width: widget.compact ? 28 : 42,
                      height: widget.compact ? 28 : 42,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: accent.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(widget.compact ? 10 : 14),
                        border: widget.colorRings ? Border.all(color: accent, width: 2) : null,
                      ),
                      child: categoryGlyph(cat, widget.compact ? 13 : 20, accent, vector: widget.vectorIcons),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Row(
                        children: [
                          Flexible(
                            child: Text(
                              e.title,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: tokens.textPrimary),
                            ),
                          ),
                          const SizedBox(width: 5),
                          if (_isRefund) const Padding(padding: EdgeInsets.only(right: 4), child: RefundChip()),
                          if (widget.refunded && !_isRefund) _refundedBadge(tokens, l10n),
                          if (e.receiptPath != null || e.receiptImage != null)
                            _badge(Icons.photo_camera_outlined, tokens.textMuted, l10n.rowReceipt),
                          if (e.disputedAt != null)
                            _badge(
                              Icons.flag_outlined,
                              tokens.colorWarning,
                              e.disputeNote?.isNotEmpty == true
                                  ? l10n.detailDisputedBy(e.disputeNote!)
                                  : l10n.rowDisputed,
                            ),
                          if (e.approvalStatus == 'pending_approval')
                            _badge(Icons.schedule_rounded, tokens.colorWarning, l10n.rowPendingApprovalTip),
                          if (_hasSyncMark) _syncBadge(tokens, l10n),
                        ],
                      ),
                    ),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(
                              _money(context, shownAmount, shownCode),
                              key: const Key('row-amount'),
                              style: AppTypography.moneyDisplay(
                                fontSize: 16,
                                color: _amountColor(tokens),
                              ).copyWith(fontWeight: FontWeight.w700, letterSpacing: -0.3),
                            ),
                            if (isForeign)
                              Padding(
                                padding: const EdgeInsets.only(left: 4),
                                child: Semantics(
                                  button: true,
                                  label: l10n.rowSwitchCurrency(base, e.currency),
                                  child: InkWell(
                                    key: const Key('row-currency-toggle'),
                                    borderRadius: BorderRadius.circular(8),
                                    onTap: () => setState(() => _showForeign = !_showForeign),
                                    child: Container(
                                      constraints: const BoxConstraints(minHeight: 28, minWidth: 28),
                                      alignment: Alignment.center,
                                      padding: const EdgeInsets.symmetric(horizontal: 6),
                                      decoration: BoxDecoration(
                                        color: showingForeign ? tokens.primaryAccent : Colors.transparent,
                                        border: Border.all(color: tokens.borderColor),
                                        borderRadius: BorderRadius.circular(8),
                                      ),
                                      child: Text(
                                        showingForeign ? e.currency : '⇄ ${e.currency}',
                                        style: TextStyle(
                                          fontSize: 11,
                                          fontWeight: FontWeight.w700,
                                          color: showingForeign ? Colors.white : tokens.textMuted,
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                          ],
                        ),
                        if (myShare != null)
                          Text(
                            l10n.rowYourShare(formatMoney(context, myShare, base)),
                            style: TextStyle(fontSize: 11, color: tokens.textMuted),
                          ),
                      ],
                    ),
                  ],
                ),
                if (!widget.compact) ...[
                  const SizedBox(height: 6),
                  Row(
                    children: [
                      if (payers != null) ...[
                        for (var i = 0; i < payers.take(2).length; i++)
                          Padding(
                            padding: EdgeInsets.only(left: i == 0 ? 0 : 0),
                            child: avatar(payers[i]),
                          ),
                        const SizedBox(width: 5),
                        Text(
                          l10n.rowPayers(payers.length),
                          style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: tokens.textSecondary),
                        ),
                      ] else
                        Tooltip(message: _who(l10n, null, payer), child: avatar(e.paidBy)),
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 6),
                        child: Text('→', style: TextStyle(fontSize: 12, color: tokens.textMuted)),
                      ),
                      for (final id in visibleSplit)
                        Padding(padding: const EdgeInsets.only(right: 2), child: avatar(id)),
                      if (overflow > 0) Text('+$overflow', style: TextStyle(fontSize: 11, color: tokens.textMuted)),
                    ],
                  ),
                ],
                if (review.needsReview) ...[
                  const SizedBox(height: 6),
                  Text(
                    review.message!,
                    key: const Key('row-review'),
                    style: TextStyle(fontSize: 12, color: tokens.colorWarning, height: 1.3),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Small "Refund" pill so a refund row is told apart from spend even in the compact list.
class RefundChip extends StatelessWidget {
  const RefundChip({super.key});

  @override
  Widget build(BuildContext context) {
    final tokens = context.tokens;
    return Container(
      key: const Key('row-refund-chip'),
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
      decoration: BoxDecoration(
        color: tokens.colorSuccess.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(6),
      ),
      child: Text(
        context.l10n.rowRefund,
        style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700, color: tokens.colorSuccess),
      ),
    );
  }
}
