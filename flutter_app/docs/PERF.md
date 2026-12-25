# Performance and stability budget (Phase 12.3)

**Status: first device pass recorded 2026-12-24.** Profile build, Motorola Edge 70 Fusion (`ZA223NLS48`), Android 17, Flutter 3.134.0+994, **dev** flavor (`env/staging.json` is not on this machine). The phone was running at **60 Hz** during this pass. The harness `over8` column counts frames over 8.3 ms (120 Hz). At 60 Hz the live budget is 16.7 ms, so treat `over8` as a strict count and use p90 / worst / `over100` for traveler-facing jank.

Debug numbers are not fps. Widget-test proxies live in `docs/perf-baseline.md`.

## Budgets (proposals; owner confirms)
| Metric | Target | Where measured | Measured |
|--------|--------|----------------|----------|
| Cold start to trips list (20 trips, profile build, mid-range Android) | < 2 s | `am start -W` + screenshot | **~1.3 s** to all-settled home (14 trips). Activity Displayed **942–979 ms**; first screenshot 400 ms later already showed “14 trips, zero loose ends”. |
| Cold start, low-end (2-3 GB) | < 3.5 s | same | Not run. No second phone. |
| Trips list scroll | >= 55 fps, jank < 3% | profile harness | raster p90 **10.3 ms**, worst **45.8 ms**, 63/494 frames over 8.3 ms. p90 is inside 16.7 ms; worst frames still drop. |
| Open a trip | < 400 ms to first paint | signed-in tap + screenshot | Fully painted by first screenshot at **707 ms**. Screencap itself takes ~500–700 ms, so this is an upper bound. Harness `open_trip_home` build p90 **0.6 ms**, build worst **66.8 ms**. |
| Add an expense (tap Save to row visible) | < 150 ms | signed-in tap + screenshot | Row, totals, and Queued chip visible by first screenshot at **763 ms**. Upper bound only. Local save finished before sync. |
| Chat scroll, 1,000 messages | >= 55 fps | profile harness | Not run at 1,000 messages. Fake-data Chat scroll: raster p90 **6.2 ms**, worst **9.4 ms**, 7/505 over 8.3 ms. |
| Map hero expand | no dropped frames > 3 in a row | DevTools | Not run. Map hero is no longer on the Flutter trip home. |
| Memory after 30 minutes of normal use | < 250 MB RSS, no growth trend | DevTools memory | Soak not run. Snapshot after signed-in checks: **449 MB RSS** / 325 MB PSS, profile build. |
| Android release size per ABI | <= 60 MB (arm64-v8a) | release `--split-per-abi` | Not run. Profile APK this pass: **152 MB** fat APK, not comparable to the release budget. |
| iOS IPA size | <= 90 MB | Xcode organizer / Codemagic artifact | Not run. |
| Battery, live location on for 1 hour | < 6% drain | OS battery stats | Not run. |

## Signed-in data wait (same phone, rahul, 14 settled trips, 153 expenses)

| Check | Target | Measured |
|-------|--------|----------|
| Local home totals / list query | < 300 ms | Copied phone SQLite, laptop timings: all trips **0.08 ms** p50, all members **0.07 ms**, 153 active expenses **0.94 ms**, home totals join **0.19 ms**. All under 300 ms. |
| All-settled home totals without waiting on chat | on screen without chat | After cold start, expanding Past trips showed Mountain Road Trip **₹536** and Nagaland **₹5,000** with Settled pills. Chat was not opened. |
| Offline save, then flush | row stays, then syncs | Airplane mode: **PerfOffline** saved locally as Queued. Network back **~3.6 s** after airplane off. Queued cleared **~22 s**, All synced **~25 s**. |

## Device harness: 2026-12-24, profile, 300 fake expenses, Horizon tabs

Command:

```bash
flutter drive --profile --flavor dev -d ZA223NLS48 --dart-define-from-file=env/dev.json \
  --driver=test_driver/integration_test.dart --target=integration_test/perf_test.dart
```

The drive uses in-memory fakes. Pull and realtime stay local so opening a trip does not call the live backend.

| Step | frames | build p90 | build worst | raster p90 | raster worst | over 8.3 ms | over 100 ms |
|------|--------|-----------|-------------|------------|--------------|-------------|-------------|
| open trips list | 92 | 0.45 | 0.65 | 6.52 | 10.57 | 1 | 0 |
| scroll trips list | 494 | 2.81 | 19.32 | 10.28 | 45.79 | 63 | 0 |
| open trip home | 144 | 0.62 | 66.79 | 9.78 | 29.48 | 124 | 0 |
| open Home/ledger | 92 | 0.57 | 0.69 | 9.25 | 18.63 | 67 | 0 |
| scroll Home/ledger | 499 | 0.87 | 10.42 | 10.09 | 42.51 | 364 | 0 |
| open Itinerary | 90 | 0.60 | 28.47 | 7.52 | 23.31 | 5 | 0 |
| scroll Itinerary | 501 | 0.96 | 6.35 | 8.33 | 34.24 | 54 | 0 |
| open Checklist | 88 | 0.87 | 35.97 | 7.81 | 17.23 | 7 | 0 |
| scroll Checklist | 498 | 0.92 | 1.54 | 8.36 | 39.62 | 53 | 0 |
| open Chat | 90 | 2.30 | 20.67 | 7.45 | 14.35 | 8 | 0 |
| scroll Chat | 505 | 1.80 | 2.92 | 6.20 | 9.43 | 7 | 0 |
| open Members | 89 | 1.73 | 34.69 | 11.19 | 14.94 | 11 | 0 |
| scroll Members | 499 | 0.93 | 1.36 | 8.34 | 40.29 | 50 | 0 |
| open Trip page | 89 | 0.97 | 36.98 | 7.37 | 14.12 | 5 | 0 |
| scroll Trip page | 497 | 0.98 | 11.38 | 7.97 | 46.45 | 47 | 0 |
| open Activity | 76 | 0.53 | **199.91** | 8.49 | 11.80 | 20 | **1** |
| scroll Activity | 572 | 3.38 | 16.52 | 9.02 | 38.53 | 306 | 0 |
| switch tabs again | 874 | 2.79 | 24.02 | 9.51 | 41.94 | 293 | 0 |
| open Insights | 88 | 0.52 | 38.81 | 5.53 | 15.30 | 1 | 0 |
| open Categories | 89 | 0.54 | 28.13 | 4.03 | 11.49 | 2 | 0 |
| open Settings | 91 | 0.54 | 19.30 | 3.79 | 8.36 | 2 | 0 |
| open New expense | 115 | 0.81 | 38.30 | 10.15 | 30.90 | 105 | 0 |
| open trips home again | 89 | 0.48 | 42.50 | 6.22 | 9.12 | 2 | 0 |

Times are milliseconds.

## Ranked misses (traveler impact)

No product code was changed for these. First pass records the number.

1. **Activity open hitch.** One frame took **200 ms** to build. That is the only `over100` in the harness. Widget test also spent 2.3 s opening Activity with ~16k widgets.
2. **Home / ledger scroll raster spikes.** p90 raster is ~10 ms, but worst frames hit **42–46 ms** on Home, trips list, Checklist, Members, and Trip page. At 60 Hz that is a visible hitch even when p90 looks fine.
3. **Open trip / new expense paint.** Several open actions have build worst **28–67 ms**. Signed-in screenshots only give upper bounds (~700 ms) because capture is slow.
4. **Offline flush wait.** After reconnect, the queued expense took **~22 s** to leave Queued and **~25 s** to show All synced. Local save itself was immediate.
5. **Memory snapshot.** 449 MB RSS on a profile build after a short signed-in session. The 250 MB / 30 min soak is still unmeasured.
6. **Not measured this pass:** low-end cold start, 1,000-message chat, 20-trip home, 500-expense signed-in trip (largest live trip had 38 expenses), release ABI size, 30 min soak, live-location battery.

Passes: cold start under 2 s; local SQLite under 300 ms; all-settled totals without opening chat; Chat scroll p90; Insights / Categories / Settings open p90.

## Procedure
```bash
cd flutter_app
flutter drive --profile --flavor dev -d ZA223NLS48 --dart-define-from-file=env/dev.json \
  --driver=test_driver/integration_test.dart --target=integration_test/perf_test.dart
flutter build apk --release --flavor prod --split-per-abi --analyze-size --target-platform android-arm64 \
  --dart-define-from-file=env/prod.json
```
Use profile mode only (debug numbers are meaningless). Staging env is preferred when `env/staging.json` exists. Record the device, OS, build number and date next to each number.

## Measures already in the code
- **Image cache capped** at 64 MB / 150 images (`main.dart`) so receipt photos and map tiles cannot grow it without bound.
- **Drift (SQLite) reads** are streams with `distinct`; lists use builders (`ListView.builder`), not eager children, on the long lists (notifications, flags, expenses).
- **Deferred map**: the trip map hero is built lazily (`DeferredTripMapHero`), collapsed by default.
- **Release builds**: R8 code and resource shrinking on, Dart obfuscation with split debug info (`store/RELEASE_PIPELINE.md`), icon tree-shaking is Flutter's default for release.
- **No blur or 3D transforms** (the WebKit jank sources, `IOS_DEFECTS.md`).
- **Feature code paths behind flags** are not built into the widget tree when the flag is off.

## Known risks to check first
1. **Parsing on the UI thread.** Backup restore (up to 10 MB JSON), CSV export and Splitwise import run on the main isolate. A 10 MB parse is on the order of 100 ms but unmeasured. If DevTools shows a long frame, move `summarizeBackup` and the importers to `Isolate.run` (not done: isolates and `FakeAsync` widget tests need a test seam). Logged as B-192.
2. **Outbox flush after a long offline period**: many queued items flush serially; watch for frame drops and battery. This pass: one queued expense took ~22 s after reconnect.
3. **Realtime reconnect storms** after airplane mode (the manager backs off up to 60 s).
4. **R8 shrinking** has not been exercised: a release build might strip a reflection-loaded class (Firebase, notifications). The first release build must be smoke-tested, not only built (B-193).
