import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../data/providers.dart';
import '../../domain/logic/flag_defaults.g.dart';

/// The Compass redesign flags (Superadmin Ops Deck). Each gates one surface; OFF keeps today's screen.
const calmPassportFlag = 'enableCalmPassportUi';
const horizonUiFlag = 'enableHorizonUi';
const webTealThemeFlag = 'enableWebTealTheme';
const webCalmDeskFlag = 'enableWebCalmDesk';

/// `(flag key, trip id)`: pass the trip id inside a trip so per-trip overrides apply, null elsewhere.
/// Falls back to the registry default while flags load so a screen never flickers between layouts.
final compassFlagProvider = Provider.family<bool, (String, String?)>((ref, k) {
  if (retiredNavFlags.contains(k.$1) && !ref.watch(legacyNavAllowedProvider)) return true;
  return ref.watch(flagProvider(k)).value ?? (defaultFeatureFlags[k.$1] ?? false);
});

/// The navigation flag the app no longer reads: one trip and home navigation ships (Calm Passport layout), and
/// `enableChatFirstNav` no longer moves Chat. It stays registered for the web app and the Ops Deck, but always reads
/// ON here.
const retiredNavFlags = {calmPassportFlag};

/// False in the app: the retired navigation flags are ignored. The older widget tests that still drive the legacy
/// and Compass docks override this to true until they are moved to the Calm Passport layout.
final legacyNavAllowedProvider = Provider<bool>((ref) => false);

/// Calm Passport layout (flag `enableCalmPassportUi`): floating dock, 5-tab trip bar. The colours are Calm either
/// way; this only picks the layout. Per-trip overrides use [compassFlagProvider] with the trip id.
final calmPassportProvider = Provider<bool>((ref) => ref.watch(compassFlagProvider((calmPassportFlag, null))));

/// Horizon look (flag `enableHorizonUi`): blue action, sunset accent, navy hero, new shapes. OFF keeps Calm Passport.
final horizonUiProvider = Provider<bool>((ref) => ref.watch(compassFlagProvider((horizonUiFlag, null))));

/// Calm Passport colour overlay on Horizon layouts (flag `enableWebTealTheme`). OFF keeps Horizon cobalt & navy.
final tealThemeProvider = Provider<bool>((ref) => ref.watch(compassFlagProvider((webTealThemeFlag, null))));

/// Calm Desk & unified Balances hero (flag `enableWebCalmDesk`). Per-trip overrides use the trip id.
final calmDeskProvider = Provider.family<bool, String?>(
  (ref, tripId) => ref.watch(compassFlagProvider((webCalmDeskFlag, tripId))),
);
