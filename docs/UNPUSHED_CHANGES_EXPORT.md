# Unpushed Changes — Export & Release Handoff

> **SUPERSEDED (2026-12-21):** everything in sections 1–2 below was committed and pushed as `4e9aa4b6` (`v3.124.0`); `main` == `origin/main`. This file is kept as a record. Current open work is tracked in [PENDING_FLAGS_AND_STITCH_UI.md](PENDING_FLAGS_AND_STITCH_UI.md).

**Exported:** 2026-12-21  
**Branch:** `main`  
**Remote:** `https://github.com/mauryarahul007/trip_tracker_2026.git`  
**Current `HEAD` (pushed to `origin/main`):** `285e079e` (`v3.123.0`)  
**Working tree diff:** `44` modified tracked files (`+3,054 / -2,974`) + `2` new docs (`docs/PENDING_FLAGS_AND_STITCH_UI.md`, `docs/UNPUSHED_CHANGES_EXPORT.md`)

> **Important distinction:**
> - **Android Phone (`com.triptracker.app.dev2`):** All current Flutter edits listed below **are already built and installed** on `motorola edge 70 fusion` (`lastUpdateTime=2026-12-21 04:53:20`).
> - **GitHub (`origin/main`):** **NONE** of the 44 modified files or 2 new docs have been committed or pushed yet.
> - **Pre-existing untracked directories (DO NOT stage/commit):** `.agents/skills/prune-tests/`, `.agents/skills/untangle-codebase/`.

---

## 1. Complete Unpushed File-by-File Inventory

### A. Shared Feature Flag Registry & Golden Fixtures (`237` → `212` flags, `-25` retired)
| File | Diff | What Changed |
| --- | ---: | --- |
| `src/types/admin.ts` | `-27` | Removed 25 retired flag keys from the `FeatureFlagKey` union |
| `src/utils/featureFlags.ts` | `-253` | Removed 25 flag entries from pack arrays, metadata blocks, and `DEFAULT_FEATURE_FLAGS` |
| `src/utils/featureFlags.test.ts` | `±17` | Updated total flag count (`237` → `212`), `core` pack activeCount (`56` → `53`), removed obsolete flag assertions |
| `docs/flutter-migration/fixtures/flags.json` | `-75` | Regenerated via `node scripts/export-golden-fixtures.mjs` |
| `flutter_app/lib/domain/logic/flag_defaults.g.dart` | `±1,732` | Regenerated Dart defaults/metadata via `node scripts/export-golden-fixtures.mjs` |
| `flutter_app/lib/domain/logic/changelog.g.dart` | `±55` | Regenerated via `node scripts/export-golden-fixtures.mjs` |

**25 flags retired locally:**
- **Dead flags (2):** `enableLifecycleNudges`, `enableWeatherItineraryNudges`
- **Batch 1 — Single-file Default-ON (11):** `cycleDestinationCovers`, `enableProgressiveNextUp`, `enableSpendWhoOwesWhom`, `enableAdvancedLocationSearch`, `enableSpendSectionChips`, `enableJumpToToday`, `enableSavedOfflineToast`, `enableGroupSpend`, `enablePassSorting`, `enableChecklistCategoryProgress`, `enableNotificationInboxPolish`
- **Batch 2 — 1–2 file Default-ON (12):** `enableTripsAppBarDiet`, `enableTidyMembers`, `enableLastSyncedCaption`, `enableOfflineFeedback`, `enableSettingsSearch`, `enableSettingsDataHub`, `enableSkeletonLoaders`, `enableShapedSkeletons`, `enableDeepLinkedTabs`, `enablePendingDots`, `enableHapticsSetting`, `enableSettingsSegmentedLists`

### B. Web App (`src/` — NOT in the Android APK)
| File | Diff | What Changed |
| --- | ---: | --- |
| `src/App.tsx` | `±9` | Baked `enableDeepLinkedTabs` to always `true` |
| `src/components/TripStack.tsx` | `±2` | Baked `cycleDestinationCovers` to always `true` |
| `src/components/ExpenseList.tsx` | `±6` | Baked `enableProgressiveNextUp` and `enableSpendWhoOwesWhom` to always `true` |
| `src/components/ExpenseForm.tsx` | `±2` | Baked `enableAdvancedLocationSearch` to always `true` |

### C. Flutter App — Onboarding & Staff Login (Installed on Phone)
| File | Diff | What Changed |
| --- | ---: | --- |
| `flutter_app/lib/features/auth/presentation/login_screen.dart` | `±903` | Option B **Live Trip Preview** onboarding (`_OptionBLivePreviewCard`, responsive 2-col `Key('login-two-column')` >= 900px, `JoinCodeBoxes`, quiet `Staff ›` trigger) + Night-Green `Staff sign in` (`Sign in to Ops Deck`) |

### D. Flutter App — Ops Deck v2 Executive Paper Console (Installed on Phone)
| File | Diff | What Changed |
| --- | ---: | --- |
| `flutter_app/lib/features/admin/admin_home_screen.dart` | `±153` | 5-slot floating pill dock (`Overview \| Bugs \| Users \| Trips \| Flags`), `extendBody: false`, moved `More` (`admin-more-tools`), web link, and sign-out to AppBar |
| `flutter_app/lib/features/admin/presentation/overview_page.dart` | `±297` | Night-Green masthead, `2×2` monochrome hairline KPI grid, flag cleanup banner, triage queue |
| `flutter_app/lib/features/admin/presentation/flags_page.dart` | `±626` | Live flag count strip, **`Global \| By Trip \| By Person`** segmented scope switcher + target picker, `FlagCleanupSheet` audit & copy plan (pruned retired pairs), upgraded `FlagDetailSheet` (`TRAVELER IMPACT` card + hairline override rows) |
| `flutter_app/lib/features/admin/presentation/bug_ledger_page.dart` | `±337` | Open/high summary strip, hairline white ticket-stub cards (mono ID, severity dot, platform chip, dashed footer, `Inspect ›`), upgraded `BugDetailSheet` (status stepper, 2×2 env metadata grid, dark-pine monospace stack trace with `Copy`) |
| `flutter_app/lib/features/admin/presentation/trips_page.dart` | `±242` | Active/grounded summary strip, hairline cards with override badge counts, upgraded `TripActionsSheet` (3-col mono strip, inline active per-trip flag overrides + 1-tap reset, danger zone) |
| `flutter_app/lib/features/admin/presentation/users_page.dart` | `±185` | Hairline user cards with filled `SUPERADMIN` badge, upgraded `UserActionsSheet` (operator header, 3-col mono strip, inline active per-person flag overrides + 1-tap reset) |

### E. Flutter App — Stitch Waves 2–4 & Flag Retirements (Installed on Phone)
| File | Diff | What Changed |
| --- | ---: | --- |
| `flutter_app/lib/features/notes/presentation/notes_tab.dart` | `±110` | Inline `"Add item..."` quick-add composer bar (`check-quick-add-input` / `check-quick-add-send`), animated progress bar, smooth `AnimatedSize` `Done (N)` accordion, baked `enablePassSorting` & `enableChecklistCategoryProgress` |
| `flutter_app/lib/features/expenses/presentation/widgets/expense_detail_sheet.dart` | `±80` | Dashed receipt perforation rule + proportional member share progress bars |
| `flutter_app/lib/features/expenses/presentation/receipt_ocr_modal.dart` | `±79` | Dark-pine hairline line-item cards with share-of-total progress bars and percentages |
| `flutter_app/lib/features/expenses/presentation/widgets/horizon_settle_list.dart` | `±75` | Animated capsule stepper dots + `Full` / `Half` quick partial-amount chips |
| `flutter_app/lib/features/notes/presentation/widgets/horizon_itinerary.dart` | `±72` | `AnimatedSwitcher` on day switch + `+ Add stop for <Day>` ghost slot |
| `flutter_app/lib/features/expenses/presentation/spend_insights_v2.dart` | `±60` | Wrapped all 4 `CustomPaint` charts in `RepaintBoundary` |
| `flutter_app/lib/features/chat/presentation/chat_pane.dart` | `±17` | `TweenAnimationBuilder` animating poll option bar widths |
| `flutter_app/lib/features/expenses/presentation/widgets/horizon_split_view.dart` | `±5` | `minHeight: 44` + smooth `180ms easeOutCubic` on split mode switcher |
| `flutter_app/lib/features/settings/presentation/settings_screen.dart` | `±220` | Baked `enableSettingsSearch`, `enableSettingsDataHub`, `enableSettingsSegmentedLists`, `enableHapticsSetting` |
| `flutter_app/lib/features/settings/presentation/settings_widgets.dart` | `±94` | Visual mini color-preview swatches inside `HorizonThemePicker` (`Paper` / `Pine` / `Auto`) |
| `flutter_app/lib/features/trips/presentation/trips_screen.dart` | `±119` | Baked `enableTripsAppBarDiet` and `enablePendingDots` |
| `flutter_app/lib/features/feedback/application/feedback_providers.dart` | `±23` | Baked `enableOfflineFeedback` |
| `flutter_app/lib/features/members/presentation/members_tab.dart` | `±14` | Baked `enableTidyMembers` |
| `flutter_app/lib/shared/widgets/skeleton_loader.dart` | `±14` | Baked `enableSkeletonLoaders` and `enableShapedSkeletons` |
| `flutter_app/lib/features/notifications/presentation/notifications_screen.dart` | `±11` | Baked `enableNotificationInboxPolish` |
| `flutter_app/lib/shared/widgets/last_synced_caption.dart` | `±5` | Baked `enableLastSyncedCaption` |
| `flutter_app/lib/main.dart` | `±5` | Baked `enableHapticsSetting` |
| `flutter_app/lib/features/expenses/presentation/expenses_tab.dart` | `±3` | Baked `enableSpendSectionChips` and `enableJumpToToday` |
| `flutter_app/lib/features/expenses/presentation/expense_form_screen.dart` | `±2` | Baked `enableSavedOfflineToast` |
| `flutter_app/lib/features/expenses/presentation/ledger_tab.dart` | `±2` | Baked `enableGroupSpend` |

### F. Tests & Docs (NOT in the Android APK)
| File | Diff | What Changed |
| --- | ---: | --- |
| `flutter_app/test/features/admin/admin_more_test.dart` | `±4` | Taps `Key('admin-more-tools')` in AppBar instead of old 6th bottom tab |
| `flutter_app/test/features/auth/auth_flows_test.dart` | `±14` | Updated button label `'Unlock Ops Deck'` → `'Sign in to Ops Deck'` |
| `flutter_app/test/features/members/members_tidy_test.dart` | `-7` | Removed obsolete `enableTidyMembers` flag-off test |
| `flutter_app/test/features/settings/phase10_ui_test.dart` | `-24` | Removed obsolete `enableSettingsDataHub`, `enableOfflineFeedback`, `enableSettingsSearch` flag-off tests |
| `flutter_app/test/features/ui_polish_test.dart` | `-8` | Removed obsolete `enableHapticsSetting` flag-off test |
| `flutter_app/test/features/ux_batch3_test.dart` | `-19` | Removed obsolete `enableLastSyncedCaption` and `enablePendingDots` flag-off tests |
| `docs/FEATURE_TEST_STEPS.md` | `+21` | Added manual & negative checks for `FLAG-CLEANUP-AND-OPS-DECK-REWRITE` |
| `docs/PENDING_FLAGS_AND_STITCH_UI.md` | new | Full tracker for remaining flag cleanup (`212` → `~35–50`) and Stitch UI polish |
| `docs/UNPUSHED_CHANGES_EXPORT.md` | new | This export handoff doc |

---

## 2. Current Verification Status

| Check | Result | Notes |
| --- | --- | --- |
| `npm run build` | PASS (`exit 0`) | Ran cleanly after all web/flag edits |
| `npm test` (full 114 files) | **Re-run before push** | `113/114` passed; fixed `featureFlags.test.ts` (`core` activeCount `53`), then verified `featureFlags.test.ts` `12/12` — run full suite once before pushing |
| `flutter analyze --no-pub` (15 edited files) | PASS | `0` errors, `0` warnings (`1` pre-existing `prefer_const_constructors` info at `trips_screen.dart:766`) |
| `admin_more_test.dart` + `phase10_ui_test.dart` | PASS (`63/63`) | Verified green after test updates |
| `admin_portal_test.dart`, `auth_flows_test.dart`, `members_tidy_test.dart`, `trip_card_stack_test.dart` | PASS | `0` failures in the 9-file run |
| `horizon_screens_test.dart`, `ux_batch3_test.dart`, `ui_polish_test.dart` | 11 pre-existing failures | `4` old `Calm desk` `/ledger` assertions, `5` old `tab-menu` assertions, `2` old `notes-fab` / `checklist-empty` assertions |
| Android `dev` debug APK (`arm64`) | INSTALLED | `216 MB`, `com.triptracker.app.dev2`, launched on `motorola edge 70 fusion` |

---

## 3. Work Still Pending (Not Started Yet)

See full breakdown in [PENDING_FLAGS_AND_STITCH_UI.md](PENDING_FLAGS_AND_STITCH_UI.md). Short checklist:
- [ ] **Flag cleanup (`212` → `~35–50`):** `43` single-file Default-ON flags, `38` 2-file Default-ON flags, `4` duplicate pairs, `8` large shell flags (`enableHorizonUi` 47 files, `enableWebCalmDesk` 19 files, etc.), and `58` Default-OFF flags.
- [ ] **Stitch UI polish:** Dark Mode Trip Home device QA, People/Invite/Sync redesign, Receipt Scanner per-item member assignment pills, Settings profile/storage header polish, Ops Deck inline override *creation* in Trip/User sheets, sticky `BugDetailSheet` quick-action row, and `MorePage` sub-pages restyle.
- [ ] **Stale Flutter tests:** Fix the `11` pre-existing widget test assertions listed above.
- [ ] **Optional version alignment:** Sync `flutter_app/pubspec.yaml` (`3.114.0+981`) with `package.json` (`3.123.0` → next bumped version).

---

## 4. Commit & Push Checklist (When Ready)

Per `.agents/AGENTS.md`:
1. **Finish any desired pending work** and run manual QA on the installed phone build.
2. **Bump version** (mandatory before commit/push):
   ```bash
   npm run release:minor   # notable features / Ops Deck + Onboarding + 25 flags retired
   ```
3. **Update `src/utils/changelog.ts`** and add a matching **ADR entry in `decisions.md`**.
4. **Re-run full verification (mandatory before push):**
   ```bash
   npm run build && npm test
   ```
5. **Stage only intended files** (do NOT `git add .` — leave `.agents/skills/prune-tests/` and `.agents/skills/untangle-codebase/` untracked):
   ```bash
   git add src/ docs/ flutter_app/ package.json package-lock.json decisions.md
   git status --short
   ```
6. **Commit with thematic narrative message body** (setting local author if global git config is unset):
   ```bash
   git -c user.name="mauryarahul007" -c user.email="mauryarahul007@gmail.com" commit -m "feat(flutter,ops): retire 25 flags, redesign onboarding/Ops Deck, apply Stitch Waves 2-4"
   git push origin main
   ```
7. **Post-push cleanup:** Confirm no background servers or daemons are left running.
