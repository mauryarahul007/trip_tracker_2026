import 'package:flutter/material.dart';

import '../../../../core/platform/haptics.dart';
import '../../../../l10n/l10n_ext.dart';
import '../../../../shared/theme/app_tokens.dart';
import '../../../../shared/theme/app_typography.dart';

/// One chip under "What for?" on the Horizon amount-first form: Food, You paid, Equal · 5, Receipt.
class HorizonFormChip {
  const HorizonFormChip(this.key, this.icon, this.label, this.onTap, {this.tone});
  final String key;
  final Widget icon;
  final String label;
  final VoidCallback? onTap;

  /// Tinted like the category (Food) when set; otherwise the blue tint.
  final BentoTone? tone;
}

/// One category chip in the Calm Desk scrollable category strip (`enableWebCalmDesk`).
class HorizonCategoryChip {
  const HorizonCategoryChip({
    required this.id,
    required this.label,
    required this.icon,
    required this.selected,
    required this.onTap,
    this.tone,
  });

  final String id;
  final String label;
  final Widget icon;
  final bool selected;
  final VoidCallback onTap;
  final BentoTone? tone;
}

/// Horizon add expense (flag `enableHorizonUi`): opens on the amount. Big amount, "What for?", chips that open
/// the payer / category / split choices, a number pad and one sticky "Save · ₹480 each" button.
class HorizonAmountFirst extends StatelessWidget {
  const HorizonAmountFirst({
    super.key,
    required this.amountText,
    required this.symbol,
    required this.titleController,
    required this.onTitleChanged,
    required this.chips,
    required this.onKey,
    required this.saveLabel,
    required this.onSave,
    required this.onMore,
    this.subLine,
    this.error,
    this.hint = '0',
    this.categoryChips,
    this.onMoreCategories,
    this.sharePreview,
    this.onAdjustSplit,
    this.onSwitchToSettle,
    this.notice,
  });

  /// What was typed so far ("2400"), empty for none.
  final String amountText;
  final String symbol;

  /// "≈ €26.80 · INR", or the evaluated sum; null hides it.
  final String? subLine;
  final String? error;
  final String hint;
  final TextEditingController titleController;
  final ValueChanged<String> onTitleChanged;
  final List<HorizonFormChip> chips;

  /// Calm desk (`enableWebCalmDesk`): scrollable category strip (`⋯` opens full picker).
  final List<HorizonCategoryChip>? categoryChips;
  final VoidCallback? onMoreCategories;

  /// Calm desk: live per-person equal share ("₹ 480.00 each") shown beneath the payer/split chips.
  final String? sharePreview;

  /// Calm desk: opens the split picker inline from the natural-language split preview.
  final VoidCallback? onAdjustSplit;

  /// Calm desk: optional segmented switcher at the top of the sheet ("Add expense | Settle up").
  final VoidCallback? onSwitchToSettle;

  /// Calm desk: single prioritized notice banner (duplicate takes precedence over restored draft).
  final Widget? notice;

  /// A digit, "." or "back".
  final ValueChanged<String> onKey;
  final String saveLabel;
  final VoidCallback? onSave;

  /// Opens every other field (date, split modes, notes).
  final VoidCallback onMore;

  static String _group(String raw) {
    if (raw.isEmpty) return raw;
    final parts = raw.split('.');
    final whole = parts.first;
    final b = StringBuffer();
    // Indian grouping (12,34,567) like the rest of the app's rupee amounts.
    if (whole.length > 3) {
      final last3 = whole.substring(whole.length - 3);
      var rest = whole.substring(0, whole.length - 3);
      final chunks = <String>[];
      while (rest.length > 2) {
        chunks.insert(0, rest.substring(rest.length - 2));
        rest = rest.substring(0, rest.length - 2);
      }
      if (rest.isNotEmpty) chunks.insert(0, rest);
      b
        ..write(chunks.join(','))
        ..write(',')
        ..write(last3);
    } else {
      b.write(whole);
    }
    if (parts.length > 1) b.write('.${parts[1]}');
    return b.toString();
  }

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    final l10n = context.l10n;
    final shown = amountText.isEmpty ? hint : _group(amountText);
    Widget key(String k, {Widget? child}) => Expanded(
      child: Padding(
        padding: const EdgeInsets.all(5),
        child: Material(
          color: t.bgSurface,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
            side: BorderSide(color: t.borderColor),
          ),
          child: InkWell(
            key: Key('pad-$k'),
            borderRadius: BorderRadius.circular(14),
            onTap: () {
              AppHaptics.selection();
              onKey(k);
            },
            child: SizedBox(
              height: 54,
              child: Center(
                child:
                    child ??
                    Text(
                      k,
                      style: TextStyle(
                        fontFamily: AppTypography.fontBody,
                        fontSize: 24,
                        fontWeight: FontWeight.w600,
                        color: t.textPrimary,
                      ),
                    ),
              ),
            ),
          ),
        ),
      ),
    );
    return Column(
      key: const Key('horizon-amount-first'),
      children: [
        // The keypad sits right under the chips, as in the mockup; spare height falls below it, above Save.
        Expanded(
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (onSwitchToSettle != null) ...[
                  Center(
                    child: Container(
                      key: const Key('horizon-mode-switcher'),
                      padding: const EdgeInsets.all(3),
                      decoration: BoxDecoration(
                        color: t.bgSurfaceHover,
                        borderRadius: BorderRadius.circular(999),
                        border: Border.all(color: t.borderColor),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Container(
                            constraints: const BoxConstraints(minHeight: 38),
                            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                            alignment: Alignment.center,
                            decoration: BoxDecoration(
                              color: t.bgSurface,
                              borderRadius: BorderRadius.circular(999),
                              border: Border.all(color: t.borderColor),
                            ),
                            child: Text(
                              l10n.horizonNewExpense,
                              style: TextStyle(
                                fontFamily: AppTypography.fontBody,
                                fontSize: 13,
                                fontWeight: FontWeight.w700,
                                color: t.textPrimary,
                              ),
                            ),
                          ),
                          Material(
                            color: Colors.transparent,
                            borderRadius: BorderRadius.circular(999),
                            child: InkWell(
                              key: const Key('horizon-switch-settle'),
                              borderRadius: BorderRadius.circular(999),
                              onTap: () {
                                AppHaptics.selection();
                                onSwitchToSettle!();
                              },
                              child: Container(
                                constraints: const BoxConstraints(minHeight: 38),
                                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                                alignment: Alignment.center,
                                child: Text(
                                  l10n.horizonSettleUp,
                                  style: TextStyle(
                                    fontFamily: AppTypography.fontBody,
                                    fontSize: 13,
                                    fontWeight: FontWeight.w600,
                                    color: t.textSecondary,
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                ],
                Text(
                  l10n.formAmount.toUpperCase(),
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    fontFamily: AppTypography.fontMono,
                    fontSize: 12,
                    letterSpacing: 1.4,
                    fontWeight: FontWeight.w600,
                    color: t.textMuted,
                  ),
                ),
                const SizedBox(height: 6),
                FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Text(
                    '$symbol $shown',
                    key: const Key('horizon-amount'),
                    style: TextStyle(
                      fontFamily: AppTypography.fontMono,
                      fontSize: 52,
                      fontWeight: FontWeight.w700,
                      letterSpacing: -1,
                      color: amountText.isEmpty ? t.textMuted : t.textPrimary,
                    ),
                  ),
                ),
                if (subLine != null)
                  Text(
                    subLine!,
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 13, color: t.textSecondary),
                  ),
                if (error != null)
                  Padding(
                    padding: const EdgeInsets.only(top: 6),
                    child: Text(
                      error!,
                      key: const Key('horizon-form-error'),
                      textAlign: TextAlign.center,
                      style: TextStyle(fontSize: 13, color: t.colorDanger),
                    ),
                  ),
                const SizedBox(height: 16),
                TextField(
                  key: const Key('title-field'),
                  controller: titleController,
                  textCapitalization: TextCapitalization.sentences,
                  decoration: InputDecoration(
                    labelText: l10n.horizonWhatFor,
                    hintText: l10n.formWhatHint,
                    floatingLabelBehavior: FloatingLabelBehavior.always,
                  ),
                  onChanged: onTitleChanged,
                ),
                const SizedBox(height: 12),
                if (categoryChips != null && categoryChips!.isNotEmpty) ...[
                  SingleChildScrollView(
                    key: const Key('horizon-category-strip'),
                    scrollDirection: Axis.horizontal,
                    child: Row(
                      children: [
                        for (final cat in categoryChips!)
                          Padding(
                            padding: const EdgeInsets.only(right: 6),
                            child: ChoiceChip(
                              key: Key('horizon-cat-${cat.id}'),
                              avatar: cat.icon,
                              label: Text(cat.label),
                              selected: cat.selected,
                              showCheckmark: false,
                              materialTapTargetSize: MaterialTapTargetSize.padded,
                              selectedColor: cat.tone == null ? t.primaryAccentLight : t.tones[cat.tone!].bg,
                              backgroundColor: t.bgSurface,
                              side: BorderSide(
                                color: cat.selected
                                    ? (cat.tone == null ? t.primaryAccent : t.tones[cat.tone!].accent)
                                    : t.borderColor,
                              ),
                              labelStyle: TextStyle(
                                fontFamily: AppTypography.fontBody,
                                fontSize: 13,
                                fontWeight: cat.selected ? FontWeight.w700 : FontWeight.w500,
                                color: cat.selected
                                    ? (cat.tone == null ? t.primaryAccent : t.tones[cat.tone!].accent)
                                    : t.textSecondary,
                              ),
                              onSelected: (_) {
                                AppHaptics.selection();
                                cat.onTap();
                              },
                            ),
                          ),
                        if (onMoreCategories != null)
                          ActionChip(
                            key: const Key('horizon-category-more'),
                            materialTapTargetSize: MaterialTapTargetSize.padded,
                            label: const Text('⋯'),
                            backgroundColor: t.bgSurface,
                            side: BorderSide(color: t.borderColor),
                            onPressed: onMoreCategories,
                          ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 10),
                ],
                Wrap(
                  alignment: categoryChips != null ? WrapAlignment.center : WrapAlignment.start,
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    for (final c in chips)
                      ActionChip(
                        key: Key(c.key),
                        materialTapTargetSize: MaterialTapTargetSize.padded,
                        avatar: c.icon,
                        label: Text(c.label),
                        backgroundColor: c.tone == null ? t.primaryAccentLight : t.tones[c.tone!].bg,
                        side: BorderSide.none,
                        labelStyle: TextStyle(
                          fontFamily: AppTypography.fontBody,
                          fontSize: 13,
                          fontWeight: FontWeight.w600,
                          color: c.tone == null ? t.primaryAccent : t.tones[c.tone!].accent,
                        ),
                        onPressed: c.onTap,
                      ),
                  ],
                ),
                if (sharePreview != null && sharePreview!.isNotEmpty) ...[
                  const SizedBox(height: 6),
                  Wrap(
                    alignment: WrapAlignment.center,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    spacing: 4,
                    children: [
                      Text(
                        sharePreview!,
                        key: const Key('horizon-share-preview'),
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontFamily: AppTypography.fontMono,
                          fontFeatures: AppTypography.tabularFigures,
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                          color: t.textSecondary,
                        ),
                      ),
                      if (onAdjustSplit != null)
                        TextButton(
                          key: const Key('horizon-share-adjust'),
                          style: TextButton.styleFrom(
                            minimumSize: const Size(48, 36),
                            tapTargetSize: MaterialTapTargetSize.padded,
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                            visualDensity: VisualDensity.compact,
                          ),
                          onPressed: onAdjustSplit,
                          child: Text(
                            'Adjust',
                            style: TextStyle(
                              fontFamily: AppTypography.fontBody,
                              fontSize: 12.5,
                              fontWeight: FontWeight.w700,
                              color: t.primaryAccent,
                            ),
                          ),
                        ),
                    ],
                  ),
                ],
                if (notice != null) ...[
                  const SizedBox(height: 8),
                  KeyedSubtree(key: const Key('horizon-single-notice'), child: notice!),
                ],
                Align(
                  alignment: Alignment.centerLeft,
                  child: TextButton(
                    key: const Key('horizon-more-details'),
                    onPressed: onMore,
                    child: Text(l10n.formMoreDetails),
                  ),
                ),
                Padding(
                  padding: EdgeInsets.zero,
                  child: Column(
                    children: [
                      for (final row in const [
                        ['1', '2', '3'],
                        ['4', '5', '6'],
                        ['7', '8', '9'],
                      ])
                        Row(children: [for (final k in row) key(k)]),
                      Row(
                        children: [
                          key('.'),
                          key('0'),
                          key('back', child: Icon(Icons.backspace_outlined, color: t.textPrimary)),
                        ],
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 10, 16, 12),
            child: SizedBox(
              width: double.infinity,
              height: 54,
              child: FilledButton(
                key: const Key('save'),
                style: FilledButton.styleFrom(
                  backgroundColor: t.primaryAccent,
                  foregroundColor: t.ctaFg,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                  textStyle: const TextStyle(
                    fontFamily: AppTypography.fontBody,
                    fontSize: 16,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                onPressed: onSave,
                child: Text(saveLabel),
              ),
            ),
          ),
        ),
      ],
    );
  }
}
