import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:trip_tracker/data/providers.dart';
import 'package:trip_tracker/shared/widgets/smooth_rows.dart';

void main() {
  Widget host(List<String> items, {required bool sliver, bool on = true}) {
    Widget row(BuildContext _, String s, int _, bool _) => SizedBox(height: 40, child: Text(s));
    return ProviderScope(
      key: ValueKey(on),
      overrides: [flagProvider(('enableSmoothUi', null)).overrideWith((ref) => Stream.value(on))],
      child: MaterialApp(
        home: sliver
            ? CustomScrollView(
                slivers: [SmoothSliverRows<String>(items: items, idOf: (s) => s, builder: row)],
              )
            : ListView(
                children: [SmoothColumn<String>(items: items, idOf: (s) => s, builder: row)],
              ),
      ),
    );
  }

  for (final sliver in [true, false]) {
    final kind = sliver ? 'sliver' : 'column';

    testWidgets('$kind rows add, fade out on delete, and settle to the list', (tester) async {
      await tester.pumpWidget(host(['a', 'b'], sliver: sliver));
      await tester.pumpAndSettle();
      await tester.pumpWidget(host(['a', 'c', 'b'], sliver: sliver));
      await tester.pumpAndSettle();
      expect(find.text('c'), findsOneWidget);
      await tester.pumpWidget(host(['a', 'b'], sliver: sliver));
      await tester.pump(const Duration(milliseconds: 50));
      expect(find.text('c'), findsOneWidget); // still leaving
      await tester.pumpAndSettle();
      expect(find.text('c'), findsNothing);
      expect(find.text('a'), findsOneWidget);
    });

    testWidgets('$kind redraws at once for a big change, and when the flag is off', (tester) async {
      await tester.pumpWidget(host(['a', 'b', 'c', 'd', 'e'], sliver: sliver));
      await tester.pumpAndSettle();
      await tester.pumpWidget(host(['z'], sliver: sliver));
      await tester.pump();
      expect(find.text('a'), findsNothing);
      await tester.pumpWidget(host(['z'], sliver: sliver, on: false));
      await tester.pumpAndSettle();
      await tester.pumpWidget(host(['y'], sliver: sliver, on: false));
      await tester.pump();
      expect(find.text('z'), findsNothing);
      expect(find.text('y'), findsOneWidget);
    });

    testWidgets('$kind copes with a row removed and brought back mid-animation', (tester) async {
      await tester.pumpWidget(host(['a', 'b'], sliver: sliver));
      await tester.pumpAndSettle();
      await tester.pumpWidget(host(['a'], sliver: sliver));
      await tester.pump(const Duration(milliseconds: 50));
      await tester.pumpWidget(host(['a', 'b'], sliver: sliver));
      await tester.pumpAndSettle();
      expect(find.text('b'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  }
}
