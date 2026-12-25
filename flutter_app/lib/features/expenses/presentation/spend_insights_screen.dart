import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../shared/theme/app_tokens.dart';
import 'spend_insights_v2.dart';

/// The Insights page, opened from the Expenses summary (flag `enableSpendInsights`).
class SpendInsightsScreen extends StatelessWidget {
  const SpendInsightsScreen({required this.tripId, super.key});

  final String tripId;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: context.tokens.bgPage,
      appBar: AppBar(
        title: const Text('Insights'),
        leading: IconButton(
          tooltip: MaterialLocalizations.of(context).backButtonTooltip,
          icon: const Icon(Icons.arrow_back_ios_new_rounded, size: 20),
          onPressed: context.pop,
        ),
      ),
      body: Align(
        alignment: Alignment.topCenter,
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 960),
          child: SafeArea(child: SpendInsightsV2Body(tripId: tripId)),
        ),
      ),
    );
  }
}
