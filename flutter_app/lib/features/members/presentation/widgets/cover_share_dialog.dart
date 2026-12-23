import 'package:flutter/material.dart';

import '../../../../domain/models/member.dart';

const coverKeep = 'keep';
const coverSplit = 'split';

/// "Who covers their share?" Returns [coverKeep], [coverSplit], a member id, or null when cancelled.
Future<String?> showCoverShareDialog(
  BuildContext context, {
  required String name,
  required String amount,
  required bool owes,
  required List<Member> takers,
  String? title,
  String? message,
  String keepLabel = 'Leave it with them to settle later',
  String confirmLabel = 'Archive',
}) {
  var choice = coverKeep;
  return showDialog<String>(
    context: context,
    builder: (ctx) => StatefulBuilder(
      builder: (ctx, setState) {
        Widget option(String value, String label) => ListTile(
          key: Key('cover-$value'),
          contentPadding: EdgeInsets.zero,
          selected: choice == value,
          leading: Icon(choice == value ? Icons.radio_button_checked : Icons.radio_button_unchecked),
          title: Text(label),
          onTap: () => setState(() => choice = value),
        );
        return AlertDialog(
          key: const Key('cover-share'),
          title: Text(title ?? (owes ? "Who covers $name's share?" : 'Who receives what $name is owed?')),
          content: SizedBox(
            width: 320,
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(message ?? (owes ? '$name still owes $amount.' : '$name is still owed $amount.')),
                  const SizedBox(height: 8),
                  option(coverKeep, keepLabel),
                  if (takers.length > 1) option(coverSplit, 'Everyone else, split equally'),
                  for (final m in takers) option(m.id, m.name),
                  const SizedBox(height: 8),
                  const Text('Old bills stay as they are.'),
                ],
              ),
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
            FilledButton(
              key: const Key('cover-confirm'),
              onPressed: () => Navigator.pop(ctx, choice),
              child: Text(confirmLabel),
            ),
          ],
        );
      },
    ),
  );
}
