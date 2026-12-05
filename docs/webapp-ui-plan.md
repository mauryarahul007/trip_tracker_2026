# Web app UI polish plan

Scope: React web app (`src/`) only. No Flutter changes. No balance, split, sync or auth logic changes.

Status (2026-12-05): plan complete. Phases 1 to 3 shipped in v3.115.0 and Phase 4 in v3.116.0. Task 3.1 closed without change: the pulse loader stays.

Changes from the draft:
- D1 is delivered by a new web-only flag, `enableWebTealTheme`, which recolours the Horizon layouts. Turning `enableHorizonUi` off would also have changed many layouts and the Flutter app.
- 1.2 uses the existing danger colour; no new owe token.
- 1.3: Settings icons were already one tint. Only notification icons changed.
- Found during testing, present with the new flag off too: Trips home header stays light in dark mode; the Add expense tooltip text is unreadable in light mode. Add both to Phase 2.

## Phase 2 result (2026-12-05, v3.115.0)

| Task | State |
|------|-------|
| 2.1 theme | done |
| 2.2 tokens | done (radius, type, spacing, motion) |
| 2.3 transitions | done: no `transition: all` left |
| 2.4 control states | done |
| 2.5 screens | **partial**: inline radius and font sizes tokenised on Login, Trips list, Balances, Spend, Add expense, Settings. Still open: `index.css` literals, inline padding and colours, other components |
| 2.6 DESIGN.md | done |

Also fixed: People tab crash, Trips home header in dark mode, unreadable Add expense tooltip.

Open items found in testing:
- Demo mode only: the demo account has no `userId`, so saving an expense silently does nothing.
- Desktop: the Spending breakdown row is narrower than the cards above it (Phase 4.4).

## Phase 2 completion and Phase 3 (2026-12-05, v3.115.0)

| Task | State |
|------|-------|
| 2.5 screens | done: radius, text and spacing literals that match a token now use it, in `index.css` and the six main screens. Off-scale values (for example 6px, 10px spacing, large display text) and components outside the six screens keep literals |
| 3.1 skeletons | closed (2026-12-05), will not do: the pulse loader from v3.114.6 (`decisions.md` 321) stays |
| 3.2 tabular figures | done |
| 3.3 balance count-up | done, under `enableMotionPolish` |
| 3.4 icons | done on trip shell, Trips list, Balances, Add expense, People, Settings; category and expense-title emoji kept |

Also fixed: trip date wrapping and clipping in the phone header (the status pill now hides when space is short).

## Decisions needed before Phase 2

| # | Decision | Recommendation | Why |
|---|----------|----------------|-----|
| D1 | One web theme: Calm teal or Horizon blue | Calm teal | Matches the Calm Passport spec in `DESIGN.md` for Flutter. Cost: `enableHorizonUi` also drives the dock layout and parts of Add expense, so those change too. Horizon blue is less work because it already wins when both flags are on. |
| D2 | Where Superadmin sign-in moves | New route `/ops-login` | Removes it from the traveler login screen. Needs a check that installed native builds can still reach it. |

## Phase 1: quick fixes (no new flags)

| Task | Files | Done when |
|------|-------|-----------|
| 1.1 Onboarding dot and button use theme colours, no hardcoded blue | `components/OnboardingSwipe.tsx` | No `#2f6fef` / `#1e40af` in the file |
| 1.2 Amount text meets 4.5:1 contrast. Add an `--color-owe-text` token (light and dark, both themes) | `index.css`, `components/BalancesSettlements.tsx` | Measured contrast passes in all four theme and mode pairs; sign or words still present |
| 1.3 Settings icons: one neutral tint, danger colour only for destructive rows | `components/SettingsView.tsx`, `index.css` | No indigo, purple, rose or amber decorative tiles |
| 1.4 Disabled Join button looks neutral | `components/LoginScreen.tsx`, `index.css` | Disabled and enabled states clearly differ |
| 1.5 Move Superadmin sign-in off the traveler login (D2) | `components/LoginScreen.tsx`, `main.tsx` | Traveler login has no Superadmin button; Superadmin can sign in at the new route; existing tests pass |

## Phase 2: one theme and fixed scales (refactor, no new flags)

| Task | Files | Done when |
|------|-------|-----------|
| 2.1 Apply D1: set the theme default, and set the same value in the Ops Deck | `utils/featureFlags.ts` | Login and signed-in screens use one action colour |
| 2.2 Define tokens: 4 radii, 6 text sizes, spacing 4/8/12/16/24, 3 durations, 1 easing | `index.css` | Tokens exist for every theme |
| 2.3 Replace the 60 `transition: all` rules with named properties | `index.css` | Zero `transition: all` |
| 2.4 One shared pressed, hover and focus-visible style for buttons, rows, chips | `index.css` | Keyboard focus visible on every control on the main screens |
| 2.5 Move radii, sizes and inline styles to tokens, one screen per change: Login, Trips list, Balances, Spend, Add expense, Settings | matching components | Each screen looks right in light and dark, mobile and desktop |
| 2.6 Update the web section of `DESIGN.md` | `DESIGN.md` | Document matches what ships |

## Phase 3: smoother feel

| Task | Files | Flag |
|------|-------|------|
| ~~3.1 Skeletons match final layout on Trips list, Balances, Spend~~ closed, pulse loader kept | none | none |
| 3.2 Tabular figures on every amount | `components/MoneyText.tsx`, call sites | none |
| 3.3 Balance totals animate with `useAnimatedNumber`; respect reduce motion | `components/BalancesSettlements.tsx`, `HorizonPositionHero.tsx` | reuse `enableMotionPolish` if its scope covers web, otherwise new flag |
| 3.4 Replace interface emoji with the SVG icon set; keep category emoji | `components/Icons.tsx`, main screens | none |

## Phase 4: screen redesigns (flag-gated)

| Task | Files | Flag |
|------|-------|------|
| 4.1 Add expense: a short form already exists (`enableCompactExpenseForm`, default ON). Audit what still stacks above the fields (tips, draft, duplicate and voice or scan prompts), show at most one notice at a time, and group entry helpers behind one control | `components/ExpenseForm.tsx`, `HorizonAmountFirst.tsx` | reuse `enableCompactExpenseForm` |
| 4.2 Login: three benefits or one product preview instead of six cards; two columns from 1024px | `components/LoginScreen.tsx`, `index.css` | new `enableLoginRefresh`, Core, default ON |
| 4.3 Join code: six character boxes with paste and autofill support | `components/LoginScreen.tsx` | same flag as 4.2 |
| 4.4 Desktop layout for signed-in screens: review the existing command centre and rail before building anything | `App.tsx`, `index.css` | reuse `enableDesktopCommandCenter` / `enableDesktopRail`; no default change without approval |

For any new flag: `types/admin.ts`, `utils/featureFlags.ts` (meta, default, pack), flag count in `featureFlags.test.ts` (currently 234).

## Verification, every phase

1. `npm install` (the checkout has no `node_modules`), then `npm run lint`, `npm test`, `npm run build`.
2. Screenshots before and after at 390px and 1440px, light and dark.
3. Flag-off check for every flag touched.
4. Manual steps appended to `docs/FEATURE_TEST_STEPS.md`.
5. Stop dev servers when testing ends.

Nothing is committed or pushed without an explicit instruction. At push time: version bump, `decisions.md`, and the bug or feature log question.

## Risks

- `index.css` is about 22,000 lines. Token changes can affect screens that were not being edited, hence one screen per change.
- Flag values saved in the Ops Deck can override code defaults, so a default change alone may not show.
- Login renders before sign-in. Confirm a new login flag resolves there.
- `ExpenseForm.tsx` is about 3,200 lines. Phase 4.1 changes layout only.
- Signed-in screens have not been visually reviewed yet. Phase 2.5 may add findings.

## Order and size

Phase 1 (small), then 2 (large), 3 (medium), 4 (large). Phase 1 does not depend on D1.
