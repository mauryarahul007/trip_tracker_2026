import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/platform/haptics.dart';
import '../../../core/platform/ocr_gateway.dart';
import '../../../data/platform/receipt_picker.dart';
import '../application/expenses_providers.dart' show tripMembersProvider;
import '../../../domain/logic/receipt_ocr_service.dart';
import '../../../domain/models/expense.dart' show ReceiptItem;
import '../../../domain/models/member.dart';
import '../../../shared/theme/app_icons.dart';
import '../../../shared/theme/app_theme.dart';
import '../../../shared/theme/app_tokens.dart';
import '../../../shared/widgets/app_button.dart';
import '../../../shared/widgets/app_text_field.dart';

/// Modal for scanning or pasting receipt text to extract itemized breakdown.
class ReceiptOcrModal extends ConsumerStatefulWidget {
  const ReceiptOcrModal({
    super.key,
    required this.tripId,
    this.defaultMemberIds = const [],
    required this.onApplyReceipt,
  });

  final String tripId;
  final List<String> defaultMemberIds;
  final void Function(ParsedReceiptData data) onApplyReceipt;

  static Future<void> show(
    BuildContext context, {
    required String tripId,
    List<String> defaultMemberIds = const [],
    required void Function(ParsedReceiptData data) onApplyReceipt,
  }) {
    // Night Sky surface (board 04 #10): own sheet chrome instead of the light AppSheet.
    return showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => Padding(
        padding: EdgeInsets.only(bottom: MediaQuery.of(ctx).viewInsets.bottom),
        child: ClipRRect(
          borderRadius: const BorderRadius.vertical(top: Radius.circular(28)),
          child: SingleChildScrollView(
            child: ReceiptOcrModal(tripId: tripId, defaultMemberIds: defaultMemberIds, onApplyReceipt: onApplyReceipt),
          ),
        ),
      ),
    );
  }

  @override
  ConsumerState<ReceiptOcrModal> createState() => _ReceiptOcrModalState();
}

class _ReceiptOcrModalState extends ConsumerState<ReceiptOcrModal> {
  final TextEditingController _textController = TextEditingController();
  ParsedReceiptData? _parsedData;
  String? _errorMessage;
  bool _isProcessing = false;

  @override
  void dispose() {
    _textController.dispose();
    super.dispose();
  }

  void _handleParseText() {
    final text = _textController.text.trim();
    if (text.isEmpty) {
      setState(() {
        _errorMessage = 'Please enter or paste receipt text to scan.';
        _parsedData = null;
      });
      return;
    }

    setState(() {
      _isProcessing = true;
      _errorMessage = null;
    });

    try {
      final parsed = parseScannedReceipt(text, widget.defaultMemberIds);
      unawaited(AppHaptics.success());
      setState(() {
        _parsedData = parsed;
        _isProcessing = false;
        _errorMessage = null;
      });
    } on ReceiptOcrException catch (e) {
      unawaited(AppHaptics.warning());
      setState(() {
        _errorMessage = e.message;
        _parsedData = null;
        _isProcessing = false;
      });
    } catch (_) {
      unawaited(AppHaptics.warning());
      setState(() {
        _errorMessage = 'Failed to parse receipt text. Please check format.';
        _parsedData = null;
        _isProcessing = false;
      });
    }
  }

  /// Take or choose a receipt photo, then read it on the phone.
  Future<void> _scanPhoto(ReceiptSource source) async {
    String? path;
    try {
      path = await ref.read(receiptPickerProvider).pick(source);
    } catch (_) {
      setState(() => _errorMessage = 'Could not open the camera or photos. Paste the receipt text instead.');
      return;
    }
    if (path == null || !mounted) return;
    await _handleImageScan(path);
  }

  Future<void> _handleImageScan(String fakeOrRealImagePath) async {
    final ocrGateway = ref.read(ocrGatewayProvider);
    setState(() {
      _isProcessing = true;
      _errorMessage = null;
    });

    try {
      final text = await ocrGateway.recognizeTextFromImage(fakeOrRealImagePath);
      if (text.trim().isEmpty) {
        throw const ReceiptOcrException(
          'Could not read text from this image. Please paste receipt text directly.',
          ReceiptOcrFailure.empty,
        );
      }
      _textController.text = text;
      final parsed = parseScannedReceipt(text, widget.defaultMemberIds);
      unawaited(AppHaptics.success());
      setState(() {
        _parsedData = parsed;
        _isProcessing = false;
      });
    } on ReceiptOcrException catch (e) {
      unawaited(AppHaptics.warning());
      setState(() {
        _errorMessage = e.message;
        _isProcessing = false;
      });
    } catch (e) {
      unawaited(AppHaptics.warning());
      setState(() {
        _errorMessage = 'OCR scanning failed. Try pasting the text manually.';
        _isProcessing = false;
      });
    }
  }

  void _toggleItemMember(int itemIndex, String memberId) {
    final parsed = _parsedData;
    if (parsed == null) return;
    final nextItems = [
      for (var i = 0; i < parsed.items.length; i++)
        if (i != itemIndex)
          parsed.items[i]
        else
          () {
            final cur = List<String>.from(parsed.items[i].assignedMemberIds);
            if (cur.contains(memberId)) {
              if (cur.length > 1) cur.remove(memberId);
            } else {
              cur.add(memberId);
            }
            return ReceiptItem(
              id: parsed.items[i].id,
              name: parsed.items[i].name,
              amount: parsed.items[i].amount,
              assignedMemberIds: cur,
            );
          }(),
    ];
    unawaited(AppHaptics.selection());
    setState(() {
      _parsedData = ParsedReceiptData(
        items: nextItems,
        subtotal: parsed.subtotal,
        tax: parsed.tax,
        tip: parsed.tip,
        discount: parsed.discount,
        total: parsed.total,
        amount: parsed.amount,
        merchant: parsed.merchant,
        date: parsed.date,
        confidence: parsed.confidence,
        rawText: parsed.rawText,
      );
    });
  }

  void _handleApply() {
    if (_parsedData == null) return;
    unawaited(AppHaptics.selection());
    widget.onApplyReceipt(_parsedData!);
    Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    return Theme(
      data: AppTheme.dark(),
      child: Builder(
        builder: (ctx) => DecoratedBox(
          decoration: const BoxDecoration(gradient: AppTokens.nightSkyGradient),
          child: Material(type: MaterialType.transparency, child: _body(ctx)),
        ),
      ),
    );
  }

  Widget _body(BuildContext context) {
    final tokens = context.tokens;
    final parsed = _parsedData;
    final tripMembers = (ref.watch(tripMembersProvider(widget.tripId)).value ?? const <Member>[])
        .where((m) => !m.archived)
        .toList();

    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 12, 20, 24),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Container(
                width: 36,
                height: 36,
                decoration: BoxDecoration(color: tokens.primaryAccent.withValues(alpha: 0.12), shape: BoxShape.circle),
                child: Icon(AppIcons.receipt, size: 20, color: tokens.primaryAccent),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Scan & Itemize Receipt',
                      style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: tokens.textPrimary),
                    ),
                    Text(
                      'Extract items, taxes and tips automatically',
                      style: TextStyle(fontSize: 12, color: tokens.textSecondary),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          if (_errorMessage != null) ...[
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: tokens.colorDanger.withValues(alpha: 0.1),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: tokens.colorDanger.withValues(alpha: 0.3)),
              ),
              child: Row(
                children: [
                  Icon(AppIcons.alert, size: 16, color: tokens.colorDanger),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(_errorMessage!, style: TextStyle(fontSize: 12.5, color: tokens.colorDanger)),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
          ],
          AppTextField(
            key: const Key('receipt_text_input'),
            controller: _textController,
            label: 'Receipt text / bill lines',
            hintText: 'e.g.\nCaffe Latte 240.00\nMuffin 180.00\nCGST 17.75\nTotal 437.75',
            maxLines: 4,
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: AppButton(
                  key: const Key('btn_scan_receipt_image'),
                  label: 'Scan receipt',
                  variant: AppButtonVariant.secondary,
                  icon: AppIcons.camera,
                  isLoading: _isProcessing,
                  onPressed: _isProcessing ? null : () => _scanPhoto(ReceiptSource.camera),
                ),
              ),
              IconButton(
                key: const Key('btn_scan_receipt_gallery'),
                tooltip: 'Choose a photo instead',
                onPressed: _isProcessing ? null : () => _scanPhoto(ReceiptSource.gallery),
                icon: const Icon(Icons.photo_library_outlined),
              ),
              Expanded(
                child: AppButton(
                  key: const Key('btn_parse_receipt'),
                  label: 'Parse Text',
                  variant: AppButtonVariant.secondary,
                  icon: AppIcons.search,
                  isLoading: _isProcessing,
                  onPressed: _isProcessing ? null : _handleParseText,
                ),
              ),
            ],
          ),
          if (parsed != null) ...[
            const SizedBox(height: 16),
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: tokens.bgSurface,
                borderRadius: BorderRadius.circular(tokens.radiusMd),
                border: Border.all(color: tokens.borderColor),
                boxShadow: tokens.shadowSm,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        parsed.merchant ?? 'Detected Receipt',
                        style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: tokens.textPrimary),
                      ),
                      if (parsed.date != null)
                        Text(parsed.date!, style: TextStyle(fontSize: 12, color: tokens.textMuted)),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Align(
                    alignment: Alignment.centerLeft,
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        color: tokens.colorSuccess.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(99),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                        child: Text(
                          '${parsed.items.length} items found',
                          style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600, color: tokens.colorSuccess),
                        ),
                      ),
                    ),
                  ),
                  const Divider(height: 20),
                  for (final (idx, item) in parsed.items.indexed) ...[
                    Container(
                      margin: const EdgeInsets.only(bottom: 6),
                      padding: const EdgeInsets.fromLTRB(10, 8, 10, 8),
                      decoration: BoxDecoration(
                        color: tokens.bgSurface.withValues(alpha: 0.45),
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: tokens.borderColor.withValues(alpha: 0.5)),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  item.name,
                                  style: TextStyle(
                                    fontSize: 13,
                                    fontWeight: FontWeight.w600,
                                    color: tokens.textPrimary,
                                  ),
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                              const SizedBox(width: 8),
                              Text(
                                item.amount.toStringAsFixed(2),
                                style: TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w700,
                                  fontFamily: 'monospace',
                                  color: tokens.textPrimary,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 5),
                          Row(
                            children: [
                              Expanded(
                                child: ClipRRect(
                                  borderRadius: BorderRadius.circular(99),
                                  child: LinearProgressIndicator(
                                    value: parsed.total > 0 ? (item.amount / parsed.total).clamp(0.0, 1.0) : 0.0,
                                    minHeight: 3,
                                    backgroundColor: tokens.borderColor.withValues(alpha: 0.35),
                                    color: tokens.primaryAccent,
                                  ),
                                ),
                              ),
                              const SizedBox(width: 8),
                              Text(
                                parsed.total > 0 ? '${((item.amount / parsed.total) * 100).round()}%' : '0%',
                                style: TextStyle(
                                  fontSize: 10.5,
                                  fontFamily: 'monospace',
                                  color: tokens.textMuted,
                                ),
                              ),
                            ],
                          ),
                          if (tripMembers.isNotEmpty) ...[
                            const SizedBox(height: 7),
                            Wrap(
                              spacing: 6,
                              runSpacing: 4,
                              children: [
                                for (final m in tripMembers)
                                  () {
                                    final selected = item.assignedMemberIds.contains(m.id);
                                    return InkWell(
                                      key: Key('ocr-item-$idx-member-${m.id}'),
                                      borderRadius: BorderRadius.circular(99),
                                      onTap: () => _toggleItemMember(idx, m.id),
                                      child: Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                        decoration: BoxDecoration(
                                          color: selected
                                              ? tokens.primaryAccent.withValues(alpha: 0.22)
                                              : Colors.transparent,
                                          borderRadius: BorderRadius.circular(99),
                                          border: Border.all(
                                            color: selected ? tokens.primaryAccent : tokens.borderColor,
                                          ),
                                        ),
                                        child: Text(
                                          m.name.split(' ').first,
                                          style: TextStyle(
                                            fontSize: 10.5,
                                            fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                                            color: selected ? tokens.textPrimary : tokens.textSecondary,
                                          ),
                                        ),
                                      ),
                                    );
                                  }(),
                              ],
                            ),
                          ],
                        ],
                      ),
                    ),
                  ],
                  if (parsed.tax > 0)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 2),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text('Tax / GST', style: TextStyle(fontSize: 12, color: tokens.textSecondary)),
                          Text(
                            parsed.tax.toStringAsFixed(2),
                            style: TextStyle(fontSize: 12, color: tokens.textSecondary, fontFamily: 'monospace'),
                          ),
                        ],
                      ),
                    ),
                  if (parsed.tip > 0)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 2),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text('Tip / Gratuity', style: TextStyle(fontSize: 12, color: tokens.textSecondary)),
                          Text(
                            parsed.tip.toStringAsFixed(2),
                            style: TextStyle(fontSize: 12, color: tokens.textSecondary, fontFamily: 'monospace'),
                          ),
                        ],
                      ),
                    ),
                  if (parsed.discount > 0)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 2),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text('Discount', style: TextStyle(fontSize: 12, color: tokens.colorSuccess)),
                          Text(
                            '-${parsed.discount.toStringAsFixed(2)}',
                            style: TextStyle(fontSize: 12, color: tokens.colorSuccess, fontFamily: 'monospace'),
                          ),
                        ],
                      ),
                    ),
                  const Divider(height: 20),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        'Total Amount',
                        style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: tokens.textPrimary),
                      ),
                      Text(
                        parsed.total.toStringAsFixed(2),
                        style: TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w800,
                          color: tokens.primaryAccent,
                          fontFamily: 'monospace',
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            AppButton(
              key: const Key('btn_apply_receipt'),
              label: 'Apply ${parsed.items.length} Items (${parsed.total.toStringAsFixed(2)})',
              variant: AppButtonVariant.primary,
              icon: AppIcons.check,
              onPressed: _handleApply,
            ),
          ],
        ],
      ),
    );
  }
}
