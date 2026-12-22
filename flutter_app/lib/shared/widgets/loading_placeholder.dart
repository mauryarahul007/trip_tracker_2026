import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../data/providers.dart';
import '../theme/app_tokens.dart';
import 'skeleton_loader.dart';

/// What a sheet or part of a screen shows while its content loads: rows shaped like that content.
/// With `enableSmoothUi` off it is the old centred spinner, [height] tall.
class LoadingPlaceholder extends ConsumerWidget {
  const LoadingPlaceholder({this.rows = 3, this.height = 120, this.header = true, super.key});

  final int rows;
  final double height;
  final bool header;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    if (!(ref.watch(flagProvider(('enableSmoothUi', null))).value ?? true)) {
      return SizedBox(
        height: height,
        child: const Center(child: CircularProgressIndicator()),
      );
    }
    final t = context.tokens;
    return Semantics(
      label: 'Loading',
      child: SkeletonLoader(
        child: Padding(
          padding: EdgeInsets.all(t.spaceLg),
          child: Column(
            key: const Key('loading-placeholder'),
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (header) ...[const SkeletonBox(width: 160, height: 22), SizedBox(height: t.spaceLg)],
              for (var i = 0; i < rows; i++)
                Padding(
                  padding: EdgeInsets.only(bottom: t.spaceMd),
                  child: Row(
                    children: [
                      const SkeletonBox(width: 36, height: 36),
                      SizedBox(width: t.spaceMd),
                      const Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            SkeletonBox(width: 140, height: 12),
                            SizedBox(height: 8),
                            SkeletonBox(width: 90, height: 10),
                          ],
                        ),
                      ),
                      const SkeletonBox(width: 56, height: 14),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
