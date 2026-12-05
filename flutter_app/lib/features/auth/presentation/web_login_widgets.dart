import 'package:flutter/material.dart';

import '../../../shared/theme/app_colors.dart';
import '../../../shared/theme/app_theme.dart';
import '../../../shared/theme/app_tokens.dart';
import '../../../shared/theme/app_typography.dart';

/// Pieces of the web app's sign-in and Staff pages (`src/components/LoginScreen.tsx`, `.is-*` rules in
/// `src/index.css`), used while `enableLoginRefresh` is ON. English-only, like the rest of these two pages.
const webPaper = Color(0xFFF7F6F2);

/// The web's tan, darkened until the title passes 4.5:1 on paper (the web value #B08A5A is 2.9:1).
const webTan = Color(0xFF86673D);

/// Window width from which the sign-in page becomes two columns, as on the web.
const webTwoColumnBreakpoint = 1024.0;

/// These pages are always light on the web, with teal actions.
ThemeData webLoginTheme() {
  final theme = AppTheme.light(horizon: true);
  final tokens = theme.extension<AppTokens>()!;
  return theme.copyWith(
    scaffoldBackgroundColor: webPaper,
    colorScheme: theme.colorScheme.copyWith(primary: AppColors.calmTeal),
    extensions: [tokens.copyWith(ctaBg: AppColors.calmTeal, ctaFg: Colors.white, primaryAccent: AppColors.calmTeal)],
  );
}

/// Artwork, brand, middle band and a dock pinned to the bottom; scrolls when the phone is short.
class WebLoginShell extends StatelessWidget {
  const WebLoginShell({
    required this.hero,
    required this.titleLead,
    required this.titleAccent,
    required this.titleKey,
    required this.tagline,
    required this.middle,
    required this.dock,
    this.allowTwoColumns = false,
    super.key,
  });

  final Widget hero;
  final String titleLead;
  final String titleAccent;
  final Key titleKey;
  final String tagline;
  final Widget middle;
  final Widget dock;
  final bool allowTwoColumns;

  Widget _brand({required bool centred}) => Column(
    crossAxisAlignment: centred ? CrossAxisAlignment.center : CrossAxisAlignment.start,
    mainAxisSize: MainAxisSize.min,
    children: [
      Text.rich(
        key: titleKey,
        textAlign: centred ? TextAlign.center : TextAlign.start,
        TextSpan(
          style: const TextStyle(
            fontFamily: AppTypography.fontTitle,
            fontSize: 32,
            fontWeight: FontWeight.w800,
            height: 1.1,
            letterSpacing: -0.8,
          ),
          children: [
            TextSpan(
              text: '$titleLead ',
              style: const TextStyle(color: AppColors.calmTeal),
            ),
            TextSpan(
              text: titleAccent,
              style: const TextStyle(color: webTan),
            ),
          ],
        ),
      ),
      const SizedBox(height: 6),
      Text(
        tagline,
        textAlign: centred ? TextAlign.center : TextAlign.start,
        style: const TextStyle(fontSize: 13.5, height: 1.4, color: AppColors.calmMute),
      ),
      const SizedBox(height: 10),
      Container(
        width: 42,
        height: 3,
        decoration: BoxDecoration(color: AppColors.calmTeal, borderRadius: BorderRadius.circular(99)),
      ),
    ],
  );

  Widget _twoColumns() => Center(
    child: SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 1040),
        child: Row(
          key: const Key('login-two-column'),
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  SizedBox(height: 240, width: double.infinity, child: hero),
                  const SizedBox(height: 20),
                  _brand(centred: false),
                  const SizedBox(height: 20),
                  middle,
                ],
              ),
            ),
            const SizedBox(width: 64),
            SizedBox(
              width: 400,
              child: Container(
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(color: AppColors.calmLine),
                  boxShadow: const [BoxShadow(color: Color(0x1414201C), blurRadius: 32, offset: Offset(0, 12))],
                ),
                child: dock,
              ),
            ),
          ],
        ),
      ),
    ),
  );

  Widget _column() => Center(
    child: ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 440),
      child: CustomScrollView(
        keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
        slivers: [
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
            sliver: SliverFillRemaining(
              hasScrollBody: false,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  hero,
                  const SizedBox(height: 12),
                  _brand(centred: true),
                  const SizedBox(height: 16),
                  Expanded(
                    child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [middle]),
                  ),
                  const SizedBox(height: 16),
                  dock,
                ],
              ),
            ),
          ),
        ],
      ),
    ),
  );

  @override
  Widget build(BuildContext context) => Scaffold(
    body: SafeArea(
      child: allowTwoColumns && MediaQuery.sizeOf(context).width >= webTwoColumnBreakpoint ? _twoColumns() : _column(),
    ),
  );
}

/// One of the three highlights on the traveler sign-in.
class WebBenefit extends StatelessWidget {
  const WebBenefit({required this.icon, required this.title, required this.body, this.tan = false, super.key});

  final IconData icon;
  final String title;
  final String body;
  final bool tan;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 8),
    child: MergeSemantics(
      child: Row(
        children: [
          Container(
            width: 36,
            height: 36,
            decoration: BoxDecoration(
              color: tan ? const Color(0xFFF4EBDD) : const Color(0xFFE4F3F0),
              borderRadius: BorderRadius.circular(11),
            ),
            child: Icon(icon, size: 18, color: tan ? const Color(0xFFA67C4A) : AppColors.calmTeal),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: AppColors.calmInk),
                ),
                Text(body, style: const TextStyle(fontSize: 13, height: 1.4, color: AppColors.calmMute)),
              ],
            ),
          ),
        ],
      ),
    ),
  );
}
