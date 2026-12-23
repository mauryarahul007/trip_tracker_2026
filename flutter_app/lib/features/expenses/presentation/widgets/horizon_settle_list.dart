import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../app/auth_state.dart';
import '../../../../core/clock.dart';
import '../../../../core/format/money.dart';
import '../../../../core/platform/feedback.dart';
import '../../../../core/platform/haptics.dart';
import '../../../../core/storage/prefs.dart';
import '../../../../data/providers.dart' show expenseRepositoryProvider, flagProvider;
import '../../../../domain/logic/expense_form_logic.dart';
import '../../../../domain/logic/settle_up.dart';
import '../../../../domain/logic/settlement.dart';
import '../../../../domain/models/member.dart';
import '../../../../l10n/l10n_ext.dart';
import '../../../../shared/theme/app_tokens.dart';
import '../../../../shared/theme/app_typography.dart';
import '../../../../shared/widgets/app_avatar.dart';
import '../../../trip_details/application/trip_nav.dart' show tripProvider;
import '../../application/expenses_providers.dart';
import '../../application/reminder_log.dart';
import '../../../members/presentation/widgets/cover_share_actions.dart';
import 'upi_payment_sheet.dart';

/// Payments to me first, then mine, then everyone else's: the order the Horizon settle plan and sheet read in.
List<Transfer> horizonSettleOrder(List<Transfer> transfers, String? me) {
  int rank(Transfer t) => me != null && t.toMemberId == me
      ? 0
      : me != null && t.fromMemberId == me
      ? 1
      : 2;
  return [...transfers]..sort((a, b) => rank(a).compareTo(rank(b)));
}

/// "UPI ready" when the person being paid has a UPI id saved, so the payment can go straight to a UPI app.
bool horizonUpiReady(Transfer t, Map<String, Member> members) => (members[t.toMemberId]?.upiId ?? '').isNotEmpty;

/// Horizon (flag `enableHorizonUi`) Settle up sheet body: "N payments clear the whole trip", then one card per
/// payment. Payments that involve me get Remind (money coming to me) and Mark paid; the rest are listed dimmed
/// and open the same record sheet on tap.
class HorizonSettleList extends ConsumerWidget {
  const HorizonSettleList({
    required this.transfers,
    required this.members,
    required this.me,
    required this.currency,
    required this.onMarkPaid,
    required this.onRemind,
    super.key,
  });

  final List<Transfer> transfers;
  final Map<String, Member> members;
  final String? me;
  final String currency;
  final ValueChanged<Transfer> onMarkPaid;

  /// Null hides Remind (e.g. no share service).
  final ValueChanged<Transfer>? onRemind;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = context.tokens;
    final l10n = context.l10n;
    final rows = horizonSettleOrder(transfers, me);
    final statusOn = ref.watch(flagProvider(('enableReminderStatus', null))).value ?? false;
    final log = statusOn ? ref.watch(reminderLogProvider) : const <String, int>{};
    String name(String id, String label) => id == me ? l10n.horizonYou : (members[id]?.name ?? label);
    return Padding(
      key: const Key('horizon-settle-list'),
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 20),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            l10n.horizonSettleClears(rows.length),
            style: TextStyle(fontFamily: AppTypography.fontBody, fontSize: 14, color: t.textSecondary),
          ),
          const SizedBox(height: 12),
          for (final (i, tr) in rows.indexed) ...[
            if (i > 0) const SizedBox(height: 10),
            _card(context, ref, i, tr, name, log),
          ],
        ],
      ),
    );
  }

  Widget _card(
    BuildContext context,
    WidgetRef ref,
    int i,
    Transfer tr,
    String Function(String, String) name,
    Map<String, int> log,
  ) {
    final payer = members[tr.fromMemberId]?.name ?? tr.fromLabel;
    final t = context.tokens;
    final l10n = context.l10n;
    final toMe = me != null && tr.toMemberId == me;
    final fromMe = me != null && tr.fromMemberId == me;
    final mine = toMe || fromMe;
    final title = toMe
        ? l10n.horizonPaysYou(name(tr.fromMemberId, tr.fromLabel))
        : fromMe
        ? l10n.horizonYouPayName(name(tr.toMemberId, tr.toLabel))
        : l10n.horizonPaysName(name(tr.fromMemberId, tr.fromLabel), name(tr.toMemberId, tr.toLabel));
    final upi = members[tr.toMemberId]?.upiId;
    final color = toMe
        ? t.colorSuccess
        : fromMe
        ? t.colorDanger
        : t.textSecondary;
    final card = Container(
      key: Key('settle-card-$i'),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: t.bgSurface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: t.borderColor),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              AppAvatar(name: members[tr.fromMemberId]?.name ?? tr.fromLabel, size: 34),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 4),
                child: Icon(Icons.arrow_forward_rounded, size: 16, color: t.textMuted),
              ),
              AppAvatar(name: members[tr.toMemberId]?.name ?? tr.toLabel, size: 34),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      key: Key('settle-card-title-$i'),
                      style: TextStyle(
                        fontFamily: AppTypography.fontBody,
                        fontSize: 15,
                        fontWeight: FontWeight.w700,
                        color: t.textPrimary,
                      ),
                    ),
                    if (toMe && remindedLabel(log, payer) != null)
                      Text(
                        remindedLabel(log, payer)!,
                        key: Key('settle-reminded-$i'),
                        style: TextStyle(fontFamily: AppTypography.fontBody, fontSize: 12, color: t.textMuted),
                      ),
                    if (mine && (upi ?? '').isNotEmpty)
                      Text(
                        upi!,
                        style: TextStyle(fontFamily: AppTypography.fontBody, fontSize: 12, color: t.textSecondary),
                      ),
                  ],
                ),
              ),
              Text(
                formatMoney(context, tr.amount, currency),
                style: TextStyle(
                  fontFamily: AppTypography.fontMono,
                  fontFeatures: AppTypography.tabularFigures,
                  fontSize: 16,
                  fontWeight: FontWeight.w700,
                  color: color,
                ),
              ),
            ],
          ),
          if (mine) ...[
            const SizedBox(height: 12),
            Row(
              children: [
                if (toMe && onRemind != null && !involvesRemovedMember(tr)) ...[
                  Expanded(
                    child: _button(
                      context,
                      Key('settle-remind-$i'),
                      Icons.notifications_none_rounded,
                      l10n.horizonRemind,
                      () {
                        onRemind!(tr);
                        ref.read(reminderLogProvider.notifier).record([payer]);
                      },
                      primary: false,
                    ),
                  ),
                  const SizedBox(width: 10),
                ],
                Expanded(
                  child: _button(
                    context,
                    Key('settle-paid-$i'),
                    fromMe ? Icons.currency_rupee_rounded : Icons.check_rounded,
                    fromMe ? l10n.horizonPayNow : l10n.horizonMarkPaid,
                    () => onMarkPaid(tr),
                    primary: true,
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
    if (mine) return card;
    return Opacity(
      opacity: 0.75,
      child: InkWell(borderRadius: BorderRadius.circular(16), onTap: () => onMarkPaid(tr), child: card),
    );
  }

  Widget _button(
    BuildContext context,
    Key key,
    IconData icon,
    String label,
    VoidCallback onTap, {
    required bool primary,
  }) {
    final t = context.tokens;
    final style = FilledButton.styleFrom(
      backgroundColor: primary ? t.primaryAccent : t.primaryAccentLight,
      foregroundColor: primary ? t.ctaFg : t.primaryAccent,
      minimumSize: const Size(0, 42),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      textStyle: const TextStyle(fontFamily: AppTypography.fontBody, fontSize: 14, fontWeight: FontWeight.w700),
    );
    return FilledButton.icon(key: key, style: style, onPressed: onTap, icon: Icon(icon, size: 16), label: Text(label));
  }
}

/// Calm desk (flags `enableHorizonUi` + `enableWebCalmDesk`) step-through Settle up sheet:
/// walks one payment at a time (`1 of N`) with editable partial amount ("Rest stays open."),
/// UPI / Pay rails only when you owe, `Remind {name}` only when someone owes you, and Skip/Next.
class HorizonSettleStepSheet extends ConsumerStatefulWidget {
  const HorizonSettleStepSheet({
    super.key,
    required this.tripId,
    required this.currency,
    this.initialTransfer,
    this.onRemind,
    this.onRecorded,
  });

  final String tripId;
  final String currency;
  final Transfer? initialTransfer;
  final ValueChanged<Transfer>? onRemind;
  final void Function(Transfer transfer, double amount)? onRecorded;

  @override
  ConsumerState<HorizonSettleStepSheet> createState() => _HorizonSettleStepSheetState();
}

class _HorizonSettleStepSheetState extends ConsumerState<HorizonSettleStepSheet> {
  final _amount = TextEditingController();
  int _stepIndex = 0;
  bool _initializedIndex = false;
  String? _syncedKey;
  String? _error;
  bool _busy = false;
  bool _popScheduled = false;

  @override
  void dispose() {
    _amount.dispose();
    super.dispose();
  }

  String _transferKey(Transfer t) => '${t.from}|${t.to}|${t.amount.toStringAsFixed(2)}';

  String _firstName(String full) {
    final trimmed = full.trim();
    if (trimmed.isEmpty) return trimmed;
    return trimmed.split(RegExp(r'\s+')).first;
  }

  List<Transfer> _buildSteps(List<Transfer> all, String? me) {
    final ordered = horizonSettleOrder(all, me);
    if (me == null) return ordered;
    final mine = ordered.where((t) => t.fromMemberId == me || t.toMemberId == me).toList();
    return mine.isNotEmpty ? mine : ordered;
  }

  void _syncFor(Transfer tr) {
    final key = _transferKey(tr);
    if (_syncedKey == key) return;
    _syncedKey = key;
    _amount.text = tr.amount.toStringAsFixed(2);
    _error = null;
  }

  Future<void> _record(Transfer tr) async {
    if (_busy) return;
    final l10n = context.l10n;
    final parsed = jsParseFloat(_amount.text);
    final plan = planSettlement(
      tr,
      amount: parsed.isNaN ? 0 : parsed,
      currency: widget.currency,
      date: todayDateString(ref.read(nowProvider)()),
      note: '',
      recorderMemberId: ref.read(myMemberIdProvider(widget.tripId)),
      groups: ref.read(tripGroupsProvider(widget.tripId)).value ?? const [],
    );
    if (plan == null) {
      if (involvesRemovedMember(tr) && parsed > 0) {
        final done = await settleRemovedMember(
          context,
          ref,
          tripId: widget.tripId,
          currency: widget.currency,
          transfer: tr,
          amount: parsed,
        );
        if (done != null) {
          if (mounted && done) setState(() => _syncedKey = null);
          return;
        }
        if (!mounted) return;
      }
      setState(() => _error = involvesRemovedMember(tr) ? l10n.settleRemovedMember : l10n.ledAmountInvalid);
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    final repo = ref.read(expenseRepositoryProvider);
    final userId = ref.read(authStateProvider).userId ?? '';
    final r = await repo.submit(plan.submission, tripId: widget.tripId, userId: userId);
    if (!mounted) return;
    if (r.isOk) {
      AppFeedback.success();
      setState(() {
        _busy = false;
        _syncedKey = null;
      });
      widget.onRecorded?.call(tr, plan.submission.amount);
    } else {
      setState(() {
        _busy = false;
        _error = r.error;
      });
    }
  }

  void _openUpi(Transfer tr, Map<String, Member> memberMap) {
    final trip = ref.read(tripProvider(widget.tripId)).value;
    final savedUpi =
        ref.read(sharedPreferencesProvider).getString('member_upi:${tr.toMemberId}') ??
        memberMap[tr.toMemberId]?.upiId ??
        '';
    final parsed = jsParseFloat(_amount.text);
    final amount = !parsed.isNaN && parsed > 0 && parsed <= tr.amount + 0.01 ? parsed : tr.amount;
    UpiPaymentSheet.show(
      context,
      fromName: tr.fromLabel,
      toName: tr.toLabel,
      toMemberId: tr.toMemberId,
      initialUpiId: savedUpi.trim(),
      amount: amount,
      currency: widget.currency,
      tripName: trip?.name,
      onConfirmSettled: () => _record(tr),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final l10n = context.l10n;
    // Read on "Mark paid" for a removed person; watched here so they are loaded by then.
    ref.watch(flagProvider(('enableCoverOnRemove', widget.tripId)));
    ref.watch(isTripAdminProvider(widget.tripId));
    final result = ref.watch(tripSettlementProvider(widget.tripId));
    final me = ref.watch(myMemberIdProvider(widget.tripId));
    final membersList = ref.watch(tripMembersProvider(widget.tripId)).value ?? const <Member>[];
    final memberMap = {for (final m in membersList) m.id: m};
    final steps = _buildSteps(result?.transfers ?? const <Transfer>[], me);

    if (steps.isEmpty) {
      if (!_popScheduled) {
        _popScheduled = true;
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted && Navigator.of(context).canPop()) {
            Navigator.of(context).pop();
          }
        });
      }
      return const SizedBox(height: 48);
    }

    if (!_initializedIndex) {
      _initializedIndex = true;
      final init = widget.initialTransfer;
      if (init != null) {
        final found = steps.indexWhere((s) => s.from == init.from && s.to == init.to);
        if (found >= 0) _stepIndex = found;
      }
    }
    final safeIdx = _stepIndex.clamp(0, steps.length - 1);
    final tr = steps[safeIdx];
    _syncFor(tr);

    final toMe = me != null && tr.toMemberId == me;
    final fromMe = me != null && tr.fromMemberId == me;
    String displayName(String id, String label) => id == me ? l10n.horizonYou : (memberMap[id]?.name ?? label);
    final payerName = memberMap[tr.fromMemberId]?.name ?? tr.fromLabel;
    final title = toMe
        ? l10n.horizonPaysYou(displayName(tr.fromMemberId, tr.fromLabel))
        : fromMe
        ? l10n.horizonYouPayName(displayName(tr.toMemberId, tr.toLabel))
        : l10n.horizonPaysName(displayName(tr.fromMemberId, tr.fromLabel), displayName(tr.toMemberId, tr.toLabel));

    final upiOn = ref.watch(flagProvider(('enableUpiPayments', widget.tripId))).value ?? false;
    final globalRailsOn = ref.watch(flagProvider(('enableGlobalPaymentRails', widget.tripId))).value ?? true;
    final payRailsOn = upiOn || globalRailsOn;
    final showUpi = fromMe && payRailsOn;
    final upiHandle = fromMe ? (memberMap[tr.toMemberId]?.upiId ?? '') : '';

    final statusOn = ref.watch(flagProvider(('enableReminderStatus', null))).value ?? false;
    final log = statusOn ? ref.watch(reminderLogProvider) : const <String, int>{};
    final reminded = toMe ? remindedLabel(log, payerName) : null;

    final parsed = jsParseFloat(_amount.text);
    final isPartial = !parsed.isNaN && parsed > 0 && parsed < tr.amount - 0.01;
    final amountColor = toMe
        ? t.colorSuccess
        : fromMe
        ? t.colorDanger
        : t.textSecondary;
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;

    return SingleChildScrollView(
      key: const Key('horizon-settle-step-sheet'),
      padding: EdgeInsets.fromLTRB(16, 0, 16, 20 + bottomInset),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Text(
                '${safeIdx + 1} of ${steps.length}',
                key: const Key('settle-step-count'),
                style: TextStyle(
                  fontFamily: AppTypography.fontMono,
                  fontFeatures: AppTypography.tabularFigures,
                  fontSize: 12.5,
                  fontWeight: FontWeight.w700,
                  color: t.textSecondary,
                ),
              ),
              if (steps.length > 1) ...[
                const SizedBox(width: 8),
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    for (var i = 0; i < steps.length.clamp(0, 6); i++)
                      AnimatedContainer(
                        duration: const Duration(milliseconds: 200),
                        curve: Curves.easeOutCubic,
                        margin: const EdgeInsets.only(right: 4),
                        width: i == safeIdx ? 18 : 6,
                        height: 6,
                        decoration: BoxDecoration(
                          color: i == safeIdx ? t.primaryAccent : t.borderColor,
                          borderRadius: BorderRadius.circular(99),
                        ),
                      ),
                  ],
                ),
              ],
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  l10n.horizonSettleClears(steps.length),
                  textAlign: TextAlign.end,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(fontFamily: AppTypography.fontBody, fontSize: 12, color: t.textMuted),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Container(
            key: const Key('settle-step-card'),
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: t.bgSurface,
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: t.borderColor),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    AppAvatar(name: payerName, size: 36),
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 6),
                      child: Icon(Icons.arrow_forward_rounded, size: 16, color: t.textMuted),
                    ),
                    AppAvatar(name: memberMap[tr.toMemberId]?.name ?? tr.toLabel, size: 36),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            title,
                            key: const Key('settle-step-title'),
                            style: TextStyle(
                              fontFamily: AppTypography.fontBody,
                              fontSize: 15,
                              fontWeight: FontWeight.w700,
                              color: t.textPrimary,
                            ),
                          ),
                          if (reminded != null)
                            Text(
                              reminded,
                              key: const Key('settle-step-reminded'),
                              style: TextStyle(fontFamily: AppTypography.fontBody, fontSize: 12, color: t.textMuted),
                            ),
                          if (upiHandle.isNotEmpty)
                            Text(
                              upiHandle,
                              style: TextStyle(
                                fontFamily: AppTypography.fontBody,
                                fontSize: 12,
                                color: t.textSecondary,
                              ),
                            ),
                        ],
                      ),
                    ),
                    Text(
                      formatMoney(context, tr.amount, widget.currency),
                      style: TextStyle(
                        fontFamily: AppTypography.fontMono,
                        fontFeatures: AppTypography.tabularFigures,
                        fontSize: 16,
                        fontWeight: FontWeight.w700,
                        color: amountColor,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                TextField(
                  key: const Key('settle-step-amount'),
                  controller: _amount,
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                  inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[\d.]'))],
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    fontFamily: AppTypography.fontMono,
                    fontFeatures: AppTypography.tabularFigures,
                    fontSize: 22,
                    fontWeight: FontWeight.w700,
                    color: t.textPrimary,
                  ),
                  decoration: InputDecoration(
                    labelText: l10n.ledAmount,
                    isDense: true,
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                    errorText: _error,
                  ),
                  onChanged: (_) => setState(() => _error = null),
                ),
                if (tr.amount >= 10) ...[
                  const SizedBox(height: 8),
                  Wrap(
                    alignment: WrapAlignment.center,
                    spacing: 8,
                    children: [
                      ActionChip(
                        key: const Key('settle-chip-full'),
                        materialTapTargetSize: MaterialTapTargetSize.padded,
                        label: Text('Full ${formatMoney(context, tr.amount, widget.currency)}'),
                        backgroundColor: t.bgSurfaceHover,
                        side: BorderSide(color: t.borderColor),
                        labelStyle: TextStyle(
                          fontFamily: AppTypography.fontMono,
                          fontSize: 11.5,
                          fontWeight: FontWeight.w700,
                          color: t.textPrimary,
                        ),
                        onPressed: () {
                          AppHaptics.selection();
                          setState(() {
                            _amount.text = tr.amount.toStringAsFixed(2);
                            _error = null;
                          });
                        },
                      ),
                      ActionChip(
                        key: const Key('settle-chip-half'),
                        materialTapTargetSize: MaterialTapTargetSize.padded,
                        label: Text('Half ${formatMoney(context, tr.amount / 2, widget.currency)}'),
                        backgroundColor: t.bgSurfaceHover,
                        side: BorderSide(color: t.borderColor),
                        labelStyle: TextStyle(
                          fontFamily: AppTypography.fontMono,
                          fontSize: 11.5,
                          fontWeight: FontWeight.w700,
                          color: t.textPrimary,
                        ),
                        onPressed: () {
                          AppHaptics.selection();
                          setState(() {
                            _amount.text = (tr.amount / 2).toStringAsFixed(2);
                            _error = null;
                          });
                        },
                      ),
                    ],
                  ),
                ],
                const SizedBox(height: 6),
                Text(
                  isPartial ? 'Rest stays open.' : l10n.settleEditToPayPart,
                  key: const Key('settle-step-partial-hint'),
                  textAlign: TextAlign.center,
                  style: TextStyle(fontFamily: AppTypography.fontBody, fontSize: 12, color: t.textMuted),
                ),
                const SizedBox(height: 14),
                Row(
                  children: [
                    if (toMe && widget.onRemind != null && !involvesRemovedMember(tr)) ...[
                      Expanded(
                        child: FilledButton.icon(
                          key: const Key('settle-step-remind'),
                          style: FilledButton.styleFrom(
                            backgroundColor: t.primaryAccentLight,
                            foregroundColor: t.primaryAccent,
                            minimumSize: const Size(0, 44),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                            textStyle: const TextStyle(
                              fontFamily: AppTypography.fontBody,
                              fontSize: 14,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          onPressed: _busy
                              ? null
                              : () {
                                  widget.onRemind!(tr);
                                  ref.read(reminderLogProvider.notifier).record([payerName]);
                                },
                          icon: const Icon(Icons.notifications_none_rounded, size: 16),
                          label: Text(
                            '${l10n.horizonRemind} ${_firstName(payerName)}',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                    ],
                    if (showUpi) ...[
                      Expanded(
                        child: FilledButton.icon(
                          key: const Key('settle-step-upi'),
                          style: FilledButton.styleFrom(
                            backgroundColor: t.primaryAccentLight,
                            foregroundColor: t.primaryAccent,
                            minimumSize: const Size(0, 44),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                            textStyle: const TextStyle(
                              fontFamily: AppTypography.fontBody,
                              fontSize: 14,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          onPressed: _busy ? null : () => _openUpi(tr, memberMap),
                          icon: const Icon(Icons.qr_code_2_rounded, size: 16),
                          label: Text((globalRailsOn && widget.currency.toUpperCase() != 'INR') ? 'Pay rails' : 'UPI'),
                        ),
                      ),
                      const SizedBox(width: 10),
                    ],
                    Expanded(
                      child: FilledButton.icon(
                        key: const Key('settle-step-pay'),
                        style: FilledButton.styleFrom(
                          backgroundColor: t.primaryAccent,
                          foregroundColor: t.ctaFg,
                          minimumSize: const Size(0, 44),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                          textStyle: const TextStyle(
                            fontFamily: AppTypography.fontBody,
                            fontSize: 14,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        onPressed: _busy ? null : () => _record(tr),
                        icon: Icon(fromMe ? Icons.currency_rupee_rounded : Icons.check_rounded, size: 16),
                        label: Text(fromMe ? 'Pay' : l10n.horizonMarkPaid),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          if (steps.length > 1) ...[
            const SizedBox(height: 10),
            Row(
              children: [
                if (safeIdx > 0)
                  TextButton.icon(
                    key: const Key('settle-step-back'),
                    onPressed: _busy
                        ? null
                        : () => setState(() {
                            _stepIndex = safeIdx - 1;
                            _syncedKey = null;
                          }),
                    icon: const Icon(Icons.arrow_back_rounded, size: 16),
                    label: const Text('Back'),
                  ),
                const Spacer(),
                TextButton.icon(
                  key: const Key('settle-step-skip'),
                  onPressed: _busy
                      ? null
                      : () => setState(() {
                          _stepIndex = (safeIdx + 1) % steps.length;
                          _syncedKey = null;
                        }),
                  icon: const Icon(Icons.arrow_forward_rounded, size: 16),
                  label: Text(safeIdx < steps.length - 1 ? 'Skip' : 'Next'),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}
