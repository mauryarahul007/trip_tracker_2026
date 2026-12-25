# Performance baseline (Phase 0 of docs/UX_ROADMAP.md)

Run: `cd flutter_app && flutter test test/perf` (tag `perf`). Re-run after each Phase 2 step and add a row.

**What it measures:** a seeded trip with 500 expenses, opened on each tab through the real router. It is a widget test, so nothing is rasterised: the numbers are build-cost proxies (wall time for open and settle, on-stage widget and Text counts, time for one fling). Settle includes fixed 15 ms real waits, so compare runs, not absolute values. Real frame timing still needs `flutter drive --profile` on a device.

The 2026-12-24 widget run opts Horizon on (`enableHorizonUi`). Older rows below used the Calm/legacy layout.

## Baseline: 2026-12-24, v3.134.0, Horizon on, laptop widget test

Device frame timings are in `flutter_app/docs/PERF.md`. This table is laptop widget cost only.

| Screen | Open + settle | Widgets on stage | Text widgets | One fling |
|--------|---------------|------------------|--------------|-----------|
| Trips home | 136 ms | 1056 | — | — |
| Ledger / Home | 1493 ms | 2931 | 76 | 522 ms |
| Itinerary | 801 ms | 3158 | 12 | 118 ms |
| Checklist / Notes | 1039 ms | 3978 | 25 | 185 ms |
| Chat | 238 ms | 3981 | 13 | 47 ms |
| Trip page / Hub | 618 ms | 4854 | 37 | 241 ms |
| Activity | 2306 ms | 15976 | 67 | 642 ms |
| New expense | 769 ms | 15976 | 76 | 102 ms |

Seeding 500 expenses through the repository: 63436 ms.

Ledger maths, same day, `flutter test test/perf/ledger_compute_baseline_test.dart`:

| Expenses | calculateSettlements | computeTotals | memberSpend | spendByDay |
|----------|----------------------|---------------|-------------|------------|
| 500 | 1.07 ms | 0.58 ms | 0.44 ms | 0.54 ms |
| 5,000 | 2.58 ms | 1.15 ms | 2.73 ms | 1.02 ms |

A 60 Hz frame is 16.7 ms. Even at 5,000 expenses the maths stays inside one frame.

Activity is the heavy widget screen: 2.3 s open and about 16k widgets on stage, because the trip shell keeps pager pages alive.

## Baseline: 2026-10-23, v3.77.5 + header Sync button, dev machine

| Metric | Expenses | Ledger | Notes |
|--------|----------|--------|-------|
| Open + settle | 539 ms | 250 ms | 554 ms |
| Widgets on stage (whole shell) | 3173 | 3173 | 3241 |
| Text widgets on stage | 20 | 80 | 20 |
| One fling | 267 ms | 406 ms | 107 ms |

Seeding 500 expenses through the repository: about 32 s (about 64 ms per submit).

## Findings
- Horizon widget cost is highest on Activity (2.3 s open, ~16k widgets) and Ledger (1.5 s open, 522 ms fling). Chat is the cheapest open.
- The trip shell keeps pager pages alive, so widget counts climb as more tabs have been opened. Activity and New expense both sat at 15976 widgets after the earlier tabs.
- Ledger maths is still well under one frame, including at 5,000 expenses.
- Device frame timings, signed-in waits, and ranked misses: `flutter_app/docs/PERF.md`.

## Not done
- **B24 telemetry:** `GrowthTelemetry` sends content-free events from a server-side allowlist (`app_open`, `sync_fail`, `queue_stuck`, `flush_ok`) behind `enableGrowthTelemetry`. Screen timings would need new server-accepted event names and a Supabase migration, so they are deferred until you decide that is wanted. Local timing lives in this harness for now.

## Phase 2 measurements (2026-10-23): is the Ledger's build maths slow?

`flutter test test/perf/ledger_compute_baseline_test.dart`: the pure functions the Ledger runs inside `build()`, averaged over 20 runs in the test VM (slower than a release build).

| Expenses | calculateSettlements | computeTotals | memberSpend | spendByDay | Sum |
|----------|----------------------|---------------|-------------|------------|-----|
| 500 | 0.88 ms | 0.74 ms | 0.39 ms | 0.21 ms | about 2.2 ms |
| 5,000 | 1.98 ms | 0.66 ms | 0.76 ms | 0.67 ms | about 4.1 ms |

A frame is 16 ms. Even at 10x the baseline trip, the maths is a quarter of one frame, so moving it to an isolate (A7), scoping watches with `select` (A5) or lazy lists in the Ledger (A4) are **not justified by these numbers**. The Ledger is a dashboard of a few dozen fixed sections, not a long list; the 500 expenses only feed aggregates.

## Found by reading, not yet measured
- `CachedPhotoProvider` decodes every photo at full resolution; callers show trip covers, avatars and thumbnails with no `ResizeImage`. Wrapping at those call sites is a cheap, low-risk memory and decode-time win (B3).
- `main()` awaits `AppSupabaseGateway.initialize` before `runApp`, so the first frame waits for it (B4). Profile cold start on a device before touching this: providers read `Supabase.instance` synchronously.
