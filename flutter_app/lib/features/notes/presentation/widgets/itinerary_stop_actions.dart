import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/platform/external_launcher.dart';
import '../../../../core/platform/haptics.dart';
import '../../../../domain/logic/itinerary_timeline_logic.dart';
import '../../../../domain/models/itinerary_item.dart';
import '../../../../shared/theme/app_tokens.dart';
import '../../../../shared/theme/app_typography.dart';
import '../../../../shared/widgets/app_sheet.dart';
import '../../../../shared/widgets/confirm_dialog.dart';
import '../../application/itinerary_providers.dart';
import 'itinerary_activity_sheet.dart';

/// What you can do with a stop: directions, add its bill, done, edit, delete.
Future<void> showItineraryStopActions(
  BuildContext context,
  WidgetRef ref,
  ItineraryItem item, {
  String? tripStartDate,
  String? tripEndDate,
}) async {
  final notifier = ref.read(tripItineraryProvider(item.tripId).notifier);
  final hasPlace = item.location != null && item.location!.trim().isNotEmpty;
  final picked = await AppSheet.show<String>(
    context: context,
    title: item.title,
    builder: (ctx) {
      final t = ctx.tokens;
      Widget row(String key, IconData icon, String label, {Color? color}) => ListTile(
        key: Key('itin-act-$key'),
        leading: Icon(icon, color: color ?? t.primaryAccent),
        title: Text(
          label,
          style: TextStyle(fontFamily: AppTypography.fontBody, fontWeight: FontWeight.w600, color: color),
        ),
        onTap: () => Navigator.of(ctx).pop(key),
      );
      return Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (hasPlace) row('directions', Icons.directions_outlined, 'Directions'),
          row('bill', Icons.receipt_long_outlined, 'Add bill for this'),
          row(
            'done',
            item.completed ? Icons.undo_rounded : Icons.check_circle_outline_rounded,
            item.completed ? 'Mark not done' : 'Mark done',
          ),
          row('edit', Icons.edit_outlined, 'Edit'),
          row('delete', Icons.delete_outline_rounded, 'Delete', color: t.colorDanger),
        ],
      );
    },
  );
  if (!context.mounted || picked == null) return;
  switch (picked) {
    case 'directions':
      unawaited(ref.read(externalLauncherProvider)(Uri.parse(getDirectionsUrl(item.location!))));
    case 'bill':
      // The form titles the expense with the stop and guesses its category, like the meal nudge does.
      unawaited(context.push('/trip/${item.tripId}/expenses/new?meal=${Uri.encodeQueryComponent(item.title)}'));
    case 'done':
      unawaited(AppHaptics.light());
      unawaited(notifier.toggle(item.id));
    case 'edit':
      unawaited(
        ItineraryActivitySheet.show(
          context,
          tripId: item.tripId,
          initialDate: item.date,
          initialItem: item,
          tripStartDate: tripStartDate,
          tripEndDate: tripEndDate,
        ),
      );
    case 'delete':
      final ok = await ConfirmDialog.show(
        context: context,
        title: 'Delete this stop?',
        message: '"${item.title}" will be removed from the plan.',
        confirmLabel: 'Delete',
        isDestructive: true,
      );
      if (ok) unawaited(notifier.delete(item.id));
  }
}
