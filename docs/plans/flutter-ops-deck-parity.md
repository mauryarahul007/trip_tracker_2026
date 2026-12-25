# Flutter Ops Deck parity with the web Ops Deck

Scope: Flutter app only. Superadmin-only screens, so no traveler feature flags. No database migrations.
Nothing is committed or pushed until asked.

## Phases

1. **Bug diagnostics**: screenshot, console logs, sync queue, full environment, history (activity log
   written on every change), similar cases, copy AI prompt, JSON export, delete, bulk status,
   category filter, sort, git SHA.
2. **Testing tools**: tagging simulator and keyword rules, financial integrity scanner, demo trip,
   webhook test ping.
3. **Flags and trips**: recipes, saved mixes, pack on/off; trip inspector, open in traveler view,
   sort, bulk archive, export.
4. **Command Center**: spend chart with timeframes, category split, pack status, service health,
   activity feed, calendar, quick actions.
5. **Remaining sections**: users (trip broadcast, bulk, trip list), features (board, bulk, search,
   progress), audit (CSV, date range, raw details, counts), tools (backup, restore, fleet CSV,
   cover gallery, storage card, danger zone).

## Deliberate differences from web

- Integrity scanner reports only. The web "Auto-Heal" button writes nothing, so it is not copied.
- Danger zone needs a typed confirmation and says it deletes cloud trips owned by this account.
- Storage card is labelled an estimate, with no hardcoded health badge.
- Webhook forwarding does not exist server-side; only save and test ping are built.

## Verification per phase

`flutter analyze`, widget tests for each new action, manual steps in `docs/FEATURE_TEST_STEPS.md`.

## Status, 25 Dec 2026

Every web Ops Deck module is in the Flutter app, uncommitted and not yet run on a device.

Deliberately left out:
- Category add, rename and delete: already in the traveller categories screen.
- Preview Traveller View: the trip inspector covers looking into a trip.
- Built-in keyword removal: not a gap. The web page also lists and removes only keywords you added.

Remaining: device pass with `docs/FEATURE_TEST_STEPS.md`, then log, version and commit when asked.
