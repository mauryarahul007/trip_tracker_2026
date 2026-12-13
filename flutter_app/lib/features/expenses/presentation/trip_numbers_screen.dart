import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../l10n/l10n_ext.dart';
import '../../../shared/theme/app_tokens.dart';
import 'ledger_tab.dart';

/// Full-screen Trip numbers, opened from Horizon Home. Back returns to trip Home.
/// Keeps the original analytics body (At a Glance, categories, people, days, details).
class TripNumbersScreen extends StatelessWidget {
  const TripNumbersScreen({required this.tripId, super.key});

  final String tripId;

  @override
  Widget build(BuildContext context) {
    final t = context.tokens;
    return Scaffold(
      backgroundColor: t.bgPage,
      appBar: AppBar(
        backgroundColor: t.bgPage,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        title: Text(context.l10n.ledNumbers),
        leading: IconButton(
          key: const Key('trip-numbers-back'),
          tooltip: MaterialLocalizations.of(context).backButtonTooltip,
          icon: const Icon(Icons.arrow_back_ios_new_rounded, size: 20),
          onPressed: context.pop,
        ),
      ),
      body: LedgerTab(tripId: tripId, numbersOnly: true),
    );
  }
}
