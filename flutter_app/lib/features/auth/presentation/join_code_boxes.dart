import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../shared/theme/app_colors.dart';
import '../../../shared/theme/app_typography.dart';

const joinCodeLength = 6;

final _joinLink = RegExp(r'/join/([A-Za-z0-9]+)');
final _notCode = RegExp(r'[^A-Z0-9]');

/// Keeps the code characters from typed or pasted text, including a pasted invite link.
String cleanJoinCode(String raw) {
  final source = _joinLink.firstMatch(raw)?.group(1) ?? raw;
  final code = source.toUpperCase().replaceAll(_notCode, '');
  return code.length > joinCodeLength ? code.substring(0, joinCodeLength) : code;
}

class _JoinCodeFormatter extends TextInputFormatter {
  @override
  TextEditingValue formatEditUpdate(TextEditingValue oldValue, TextEditingValue newValue) {
    final code = cleanJoinCode(newValue.text);
    return TextEditingValue(
      text: code,
      selection: TextSelection.collapsed(offset: code.length),
    );
  }
}

/// Six character boxes drawn behind one real field, so typing, paste and screen readers behave normally.
class JoinCodeBoxes extends StatefulWidget {
  const JoinCodeBoxes({required this.controller, required this.onSubmitted, super.key});

  final TextEditingController controller;
  final ValueChanged<String> onSubmitted;

  @override
  State<JoinCodeBoxes> createState() => _JoinCodeBoxesState();
}

class _JoinCodeBoxesState extends State<JoinCodeBoxes> {
  final _focus = FocusNode();

  @override
  void initState() {
    super.initState();
    _focus.addListener(_refresh);
    widget.controller.addListener(_refresh);
  }

  @override
  void dispose() {
    widget.controller.removeListener(_refresh);
    _focus.dispose();
    super.dispose();
  }

  void _refresh() => setState(() {});

  @override
  Widget build(BuildContext context) {
    final code = widget.controller.text;
    final active = code.length < joinCodeLength ? code.length : joinCodeLength - 1;
    return SizedBox(
      height: 48,
      child: Stack(
        children: [
          Positioned.fill(
            child: ExcludeSemantics(
              child: Row(
                children: [
                  for (var i = 0; i < joinCodeLength; i++) ...[
                    if (i > 0) const SizedBox(width: 6),
                    Expanded(child: _box(i < code.length ? code[i] : '', focused: _focus.hasFocus && i == active)),
                  ],
                ],
              ),
            ),
          ),
          // The real field is invisible but on top, so taps and long-press paste reach it.
          Positioned.fill(
            child: Semantics(
              label: 'Enter 6-digit trip code',
              child: TextField(
                key: const Key('join-code-field'),
                controller: widget.controller,
                focusNode: _focus,
                inputFormatters: [_JoinCodeFormatter()],
                textCapitalization: TextCapitalization.characters,
                autocorrect: false,
                enableSuggestions: false,
                textInputAction: TextInputAction.go,
                onSubmitted: widget.onSubmitted,
                showCursor: false,
                expands: true,
                minLines: null,
                maxLines: null,
                style: const TextStyle(color: Colors.transparent, fontSize: 16),
                decoration: const InputDecoration(
                  filled: false,
                  isCollapsed: true,
                  border: InputBorder.none,
                  enabledBorder: InputBorder.none,
                  focusedBorder: InputBorder.none,
                  contentPadding: EdgeInsets.zero,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _box(String char, {required bool focused}) => Container(
    alignment: Alignment.center,
    decoration: BoxDecoration(
      color: Colors.white,
      borderRadius: BorderRadius.circular(10),
      border: Border.all(
        color: focused
            ? AppColors.calmTeal
            : char.isEmpty
            ? AppColors.calmLine
            : const Color(0xFF9FCDC4),
        width: focused ? 2 : 1,
      ),
    ),
    child: Text(
      char,
      textScaler: TextScaler.noScaling,
      style: const TextStyle(
        fontFamily: AppTypography.fontMono,
        fontSize: 17,
        fontWeight: FontWeight.w700,
        color: AppColors.calmInk,
      ),
    ),
  );
}
