export interface ChangelogEntry {
  version: string;
  date: string; // YYYY-MM-DD
  changes: string[]; // customer-facing bullets
}

// Hand-maintained, newest first. Add an entry for every release (changelog.test.ts
// fails if the package.json version has none). Kept as a static array rather than
// parsed from decisions.md/BUGS.md: those are prose for developers, not client data.
export const CHANGELOG_ENTRIES: ChangelogEntry[] = [
  {
    version: '3.136.2',
    date: '2026-12-30',
    changes: [
      'Phone app fixed: the total for a day now counts every expense that day, including those behind View more.',
      'Phone app: the trips and trip home screens stay readable with large text, and Remind all is easier to read in dark mode.',
      'Phone app: the balance card shows how much is settled and the full amount when several people owe you.',
      'Phone app: people keep the same avatar colour everywhere, tab switchers look the same, and an empty checklist has one clear way to add an item.',
    ],
  },
  {
    version: '3.136.1',
    date: '2026-12-29',
    changes: [
      'Your trips load faster. The phone app now asks for the whole home screen at once, and loads chat and itinerary when you open a trip.',
      'On the web, your saved trips appear right away and update in the background.',
      'Fixed: on the web, home totals could leave out expenses once you had more than 1,000 across your trips.',
    ],
  },
  {
    version: '3.136.0',
    date: '2026-12-25',
    changes: [
      'Phone app: a few older layout options are gone, so everyone now gets the same trip screens.',
      'Phone app: the Settle link on an expense is easier to tap, and screen readers read expense rows by name.',
    ],
  },
  {
    version: '3.135.0',
    date: '2026-12-25',
    changes: [
      'Phone app: automatic crash reports now record which screen and part of the app had the problem, so it can be fixed faster.',
    ],
  },
  {
    version: '3.134.0',
    date: '2026-12-24',
    changes: [
      'New expense keeps one Repeat last action. The extra Clone last chip is gone.',
      'Hub is now one Trip page: people, invite, receipts, insights, activity, map, money rules, mute, live location, tools, and close.',
      'On the web, the trip ⋯ menu is Trip, Activity, and Map. Trip settings live on that Trip page.',
      'Phone app: the all-settled home loads trip totals without waiting on chat, and Hub no longer shows a cover photo or Map and photos. Expense receipts still work.',
    ],
  },
  {
    version: '3.133.1',
    date: '2026-12-23',
    changes: ['Fixed: a trip that had gone missing from the phone app now comes back on the next sync.'],
  },
  {
    version: '3.133.0',
    date: '2026-12-23',
    changes: [
      'Settings is shorter: it is now split into App, This trip and Account tabs, with a search button at the top.',
      'Trip settings is split into Money, For you and Manage, so close and delete are kept apart from everyday switches.',
      'Close trip and Geotag expenses now live in Trip settings.',
    ],
  },
  {
    version: '3.132.0',
    date: '2026-12-23',
    changes: [
      'Archiving someone who still owes or is owed money now asks who covers it. Old bills stay as they are.',
      'Settling with a person who was removed now lets you mark it paid or choose who covers it, instead of showing an error.',
      'Fixed: a removed person\'s share no longer disappears from Settle up, so a trip is not shown as settled while money is open.',
      'People who are on a bill can no longer be deleted, only archived.',
    ],
  },
  {
    version: '3.131.0',
    date: '2026-12-23',
    changes: [
      'Web: the itinerary is now shared with everyone on the trip and reads as one scroll, with a next-stop bar and a menu to remove stops or clear the plan, with Undo.',
      'Phone app: when every trip is settled, the home shows your latest trips as memory cards, with New trip and Join with code.',
    ],
  },
  {
    version: '3.130.0',
    date: '2026-12-23',
    changes: [
      'Phone app: the itinerary is now shared with everyone on the trip, including stops you add offline.',
      'Phone app: the whole trip reads in one scroll, with a next-stop bar, and you can remove stops made from expenses or clear the plan, with Undo.',
      'Phone app: tabs you are not looking at no longer redo their work, and custom categories can be reordered again in the new layout.',
    ],
  },
  {
    version: '3.129.0',
    date: '2026-12-22',
    changes: [
      'Phone app: new rows slide in and deleted ones collapse, and ticking an item animates.',
      'Phone app: placeholders replace spinners while content loads, and an import no longer greys out every Trip tools option.',
      'Phone app: amounts line up with fixed-width digits, and small photo previews load lighter.',
    ],
  },
  {
    version: '3.128.0',
    date: '2026-12-22',
    changes: [
      'Web: trip Home, Itinerary, Checklist, Chat and Trip settings now look and work like the phone app.',
      'Web: add a person with just their name. Their email appears when they join with Google, and trip admins can tap a member to edit.',
      'Fixed: a changed member email now saves, and no Gmail address is guessed from a name any more.',
    ],
  },
  {
    version: '3.127.1',
    date: '2026-12-21',
    changes: [
      'Fixed Collapse all on Trip Home so older expense days revealed by tapping View more (or Load more past 50 items) stay collapsed consistently instead of opening half-collapsed and half-expanded.',
    ],
  },
  {
    version: '3.127.0',
    date: '2026-12-21',
    changes: [
      'Enabled 11 everyday polish features by default for device soak: Simplified vs. Direct debt toggle in Trip Settings, Sticky ledger day headers, Category icon color rings, Manual category reorder, Sync queue inspector, Ambient offline outbox drawer, Settlement date & note, Spend burn-rate forecast, Quiet hours, What’s New hub, and Suggest a Feature feedback.',
      'Retired 11 settled always-on flags (Batch 3: guest join, trip polls, amount keypad, expense multi-select, quick filter chips, first-run tour, pass edit/delete, receipt gallery, trip accent, trip switcher, trips overview) plus legacy boardingPassLogin — bringing the registry down from 160 to 148 live flags (102 ON / 46 OFF, 89 total retired from 237).',
    ],
  },
  {
    version: '3.126.0',
    date: '2026-12-21',
    changes: [
      'Upgraded Main Settings (Option A) with clear section headers separating Appearance, Preferences, Data & Backup, and This Trip.',
      'Redesigned Trip Settings (Option A) with a perforated trip-stub identity header (status pill, Owner badge, dates, currency summary), explicit scope-grouped sections (Trip rules, This phone only, Setup & recovery, Owner lifecycle), live Categories and Recycle bin counts, and an outlined Delete trip card.',
      'Polished five Wave 5 Flutter screens: Global Balances (Night-Green overall net hero), Storage & Data (cache size badge), Category Manager (Calm Passport tint pills), Recycle Bin (monospace expiry pills), and Share Trip (perforated boarding-pass ticket card).',
    ],
  },
  {
    version: '3.125.0',
    date: '2026-12-21',
    changes: [
      'Upgraded the People tab with a live sync health banner, Linked/Invited member status dots, and an Invite hero card showing your trip join code.',
      'Receipt Scanner now includes interactive member chips on every parsed line item so you can assign items directly to people before applying.',
      'Added storage usage and last-synced status pills to the Settings profile header card.',
      'Ops Deck gained quick-action buttons on Bug Detail (Mark Fixed, Won’t fix, Reopen), inline Add flag override forms directly inside Trip and User sheets, and Executive Paper restyling for More and Features.',
      'Fixed cold-read feature-flag loading races (BUG-379), added a defensive duplicate-GlobalKey guard in Spend (BUG-306), aligned Flutter pubspec version with the app release, and retired 13 more settled flags (173 down to 160).',
    ],
  },
  {
    version: '3.124.2',
    date: '2026-12-21',
    changes: ['Fixed the Flutter member menu sometimes missing the Delete option the first time you opened it.'],
  },
  {
    version: '3.124.1',
    date: '2026-12-21',
    changes: [
      'Simplified the Flutter app by making 39 long-standing, already-on features permanent (trip card stack, grid tiles, pins, Settle all, Today card, quick amounts, and more), so they load faster and cannot be switched off by mistake.',
    ],
  },
  {
    version: '3.124.0',
    date: '2026-12-21',
    changes: [
      'Redesigned Flutter onboarding with a live trip preview, inline join-code boxes, and a dedicated Staff sign-in screen that routes straight to the Ops Deck.',
      'Rebuilt the Superadmin Ops Deck into an Executive Paper Console with a 5-slot dock, Bug Ledger ticket-stubs, dark-pine stack traces with copy, upgraded Trip/User/Flag detail sheets, and inline per-trip / per-person flag overrides.',
      'Added inline Checklist quick-add with smooth Completed accordion animation, Expense Detail dashed receipt rules and proportional share bars, Receipt OCR line-item cards, and mini color swatches in the Settings Theme Picker.',
      'Retired 25 settled or dead feature flags across web and Flutter (237 to 212) to simplify maintenance and speed up runtime checks.',
    ],
  },
  {
    version: '3.123.0',
    date: '2026-12-21',
    changes: [
      'Upgraded the Flutter Calm Passport UI based on Google Stitch design review across Trip Home, Trips Home, and Add Expense.',
      'Added an inline counterparty summary and Settle up pill inside the Trip Home hero, plus a quiet single-line sync pill in the trip header.',
      'Added perforated passport-stub footers on Trips Home rows (packing progress and settled stamps) and a one-tap Join pill in the Trips Home header.',
      'Simplified adding expenses to 1 tap: tapping + now jumps straight to the amount-first form, with a conditional Settle up switcher, inline Date and Clone last chips, and a natural-language split preview with Adjust.',
    ],
  },
  {
    version: '3.122.0',
    date: '2026-12-19',
    changes: [
      'Refined the Flutter trip workspace with Calm Studio polish across Home, Itinerary, Checklist, Chat, and Trips Home.',
      'Food and spend categories now use warm Calm Passport pastel tiles and bars instead of purple accents, and the Settlements badge no longer truncates.',
      'Removed duplicate progress bars and avatars on Home, duplicate empty-day buttons on Itinerary, and the extra floating + button above the Checklist dock.',
      'Seated the dock + button flush inside the bottom bar, added Pre/Post date markers on Itinerary, clearer Day/Total spend headers, and poll percentages in Chat.',
    ],
  },
  {
    version: '3.118.1',
    date: '2026-12-07',
    changes: [
      'Your trip budget is now saved with the trip, so it stays after reinstalling the app or clearing the browser, and everyone on the trip sees the same budget.',
    ],
  },
  {
    version: '3.118.0',
    date: '2026-12-07',
    changes: [
      'Opening a trip now shows the route map for a moment, then the trip page slides up to full screen on its own. Touch the screen to keep the map in view.',
    ],
  },
  {
    version: '3.117.1',
    date: '2026-12-05',
    changes: ['Spend Settlements on the website now lists every payment on its own row with its date, and each row opens that payment.'],
  },
  {
    version: '3.117.0',
    date: '2026-12-05',
    changes: [
      'The Android and iOS app has the new sign-in screen: three highlights, six boxes for your trip code, and a Staff link to a redesigned Ops Deck page.',
      'Amounts in the app now have a space after the currency symbol (₹ 1,234.50), matching the website.',
      'Spend rows with long amounts no longer overflow at large text sizes.',
    ],
  },
  {
    version: '3.116.2',
    date: '2026-12-05',
    changes: ['The web sign-in screen has a small Staff link again, so Superadmin sign-in is reachable without typing its address.'],
  },
  {
    version: '3.116.1',
    date: '2026-12-05',
    changes: ['Maintenance release: no changes to how the app looks or works.'],
  },
  {
    version: '3.116.0',
    date: '2026-12-05',
    changes: [
      'New sign-in screen on web: three clear highlights, six boxes for your trip code (paste an invite link too), and two columns on wide screens.',
      'Add expense warns about a likely duplicate and tells you when it restored an unsaved draft.',
      'Desktop fixes: the + button no longer covers Spend, and the Spending breakdown card is full width.',
      'Trip activity now has its own icon, so it no longer looks like a second notifications bell.',
    ],
  },
  {
    version: '3.115.0',
    date: '2026-12-05',
    changes: [
      'Cleaner web look: one teal colour across sign-in and trips, consistent text sizes and spacing, and drawn icons in place of most interface emoji.',
      'Dark and light mode fixes: the Trips header and the Add expense tip are now readable, and the trip date no longer wraps on phones.',
      'Smoother feel: clearer hover, press and keyboard focus states, aligned amounts, and a balance total that counts up.',
      'Fixed the People tab crashing when opened.',
      'Superadmin sign-in moved to its own address; the traveler sign-in screen no longer shows it on the web.',
      'Packing suggestions no longer add winter gear when the forecast says it is warm.',
    ],
  },
  {
    version: '3.114.10',
    date: '2026-11-30',
    changes: [
      'Spend Expand all / Collapse all works in one tap on web and Flutter (label no longer fights day cards).',
    ],
  },
  {
    version: '3.114.9',
    date: '2026-11-30',
    changes: [
      'CI unblocked: changelog entries for recent patches and Flutter login const-analysis clean.',
    ],
  },
  {
    version: '3.114.8',
    date: '2026-11-30',
    changes: [
      'Build fix: removed unused login invite-blurb state and formatted Flutter login sources.',
    ],
  },
  {
    version: '3.114.7',
    date: '2026-11-30',
    changes: [
      'New default login: light itinerary-strip homepage for travelers and Superadmin Ops Deck (web + Flutter).',
      'Superadmin opens a matching Ops Deck shell with six capability tiles and Unlock.',
    ],
  },
  {
    version: '3.114.6',
    date: '2026-11-30',
    changes: [
      'Spend: Expand/Collapse all is back under Horizon polish, quieter filter toolbar, and List/Timeline toggle restored.',
      'Centered Uiverse pulse loader on login, logout, trips boot, Spend, Chat, Settings, Share, and other traveler loading screens.',
    ],
  },
  {
    version: '3.114.5',
    date: '2026-11-30',
    changes: [
      'Hub is tiles-only: Route card removed on web and Flutter so the trip name is not clipped under the sticky header.',
      'Verified Superadmins (including Google sign-in) land on Ops Deck via is_superadmin(); Preview Traveler View still available.',
      'Horizon polish: clearer money amounts, budget edit from pace, report forms above the dock, and denser Spend/Balances/Hub chrome.',
    ],
  },
  {
    version: '3.114.4',
    date: '2026-11-30',
    changes: [
      'CI/deploy build unblocked: unused React import and Expense test fixture types in Horizon Budget Pace.',
    ],
  },
  {
    version: '3.114.3',
    date: '2026-11-30',
    changes: [
      'Money amounts show a space after ₹ or INR across the web app.',
      'Switching trips from Hub opens Balances, matching the money-first loop.',
      'Horizon visual parity: Budget pace under Balances, Settle plan + All settled empty, Hub tinted tiles (flag enableWebVisualPolish).',
    ],
  },
  {
    version: '3.114.2',
    date: '2026-11-29',
    changes: [
      'Production deploy unblocked so trip-tracker.blackmaroon.in can update again after a TypeScript build break.',
      'GitHub Pages builds now ship real Supabase keys so Continue with Google works on the github.io host too.',
    ],
  },
  {
    version: '3.114.1',
    date: '2026-11-29',
    changes: [
      'Spend: clearer day expand/collapse, one Settlements card, and leaner filter chips when Horizon is on.',
      'Chat composer stays clear of the bottom dock; empty chat offers quick suggestion chips.',
      'Hub and Balances denser: you-first share, settle CTAs, and Trip Wrapped under More.',
    ],
  },
  {
    version: '3.114.0',
    date: '2026-11-29',
    changes: [
      'Notification preferences now includes switches for New expenses, Payments, Members, and Pass reminders so you control which push alerts reach your phone (Flutter).',
      'Web app Horizon look (dock, trips home, money, settings, and travel chrome) when Horizon UI is on — matches the Flutter redesign.',
      'Ops Deck: searchable Flags, Trips, Users, Features, Audit, and Bugs lists, plus a solid SA menu and shorter flag descriptions.',
    ],
  },
  {
    version: '3.113.0',
    date: '2026-11-25',
    changes: [
      'Pays for: a new expense now always covers your partner when you are on it, even if the last split left them out, so it opens as Shares with you counting as 2 (Flutter).',
      'Organisers can delete a member from People. Someone on no expense is removed after a confirm; someone on any expense can only be archived, so balances never change (Flutter).',
    ],
  },
  {
    version: '3.112.0',
    date: '2026-11-25',
    changes: [
      'Pays for now works on every way of adding an expense: Quick add leaves your partner out and charges you both shares too (Flutter).',
      'If your partner is ticked into a split (a saved draft, a remembered split, or by hand), a "<you> pays for <partner> · Apply" chip fixes it in one tap (Flutter).',
    ],
  },
  {
    version: '3.111.0',
    date: '2026-11-25',
    changes: [
      'Couples count as 2 now works like a couple: on People, pick who a member pays for (e.g. your partner). New expenses leave your partner out and charge you both shares, so ₹300 between you, your partner and Rohan is ₹200 / ₹0 / ₹100 (Flutter).',
      'Your partner\'s row reads "Paid for by <you>" and yours "Counts as 2"; if you are not on an expense, your partner is charged normally. Extra people not in the trip can still be added as +1 to +3 (Flutter).',
    ],
  },
  {
    version: '3.110.0',
    date: '2026-11-25',
    changes: [
      'Couples count as 2: on People, an organiser can set how many people a member stands for (1 to 4), and the row reads "Counts as 2" (Flutter).',
      'New expenses in that trip start as a Shares split using those counts, so ₹400 between a couple and two others is ₹200 / ₹100 / ₹100; saved expenses are unchanged (Flutter).',
    ],
  },
  {
    version: '3.109.0',
    date: '2026-11-25',
    changes: [
      'Join with code shows the trip name, dates and people as soon as the 6-character code is in, or says when no trip uses it (Flutter).',
      'All balances has a Remind everyone button that shares one message listing who owes you what (Flutter).',
      'After you remind someone, their row reads "Reminded today" or "Reminded 2d ago" on All balances and in Settle up (Flutter).',
    ],
  },
  {
    version: '3.108.0',
    date: '2026-11-25',
    changes: [
      'New trip asks for Starts and Ends, Currency beside an optional Budget and a cover colour, and "Create and invite" opens the invite sheet; Join with code fills in a code you already copied (Flutter).',
      'Me opens with one card for Notifications, Default currency and Fingerprint lock; Storage shows a usage bar with Data saver and Clear cache (Flutter).',
      'Diagnostics shows Sync and Queue cards with a Copy log button, legal pages open with a list of sections, and Delete account puts Cancel and Delete side by side (Flutter).',
    ],
  },
  {
    version: '3.107.0',
    date: '2026-11-25',
    changes: [
      'Trip settings put the trip rules in one card, with Freeze, Archive and Close trip as rows and Delete trip at the end; Close out shows a short checklist and one Freeze and close button (Flutter).',
      'Invite shows the code beside its QR with Copy, a Can add expenses / View only switch, WhatsApp and Copy link; a sync conflict shows your version and theirs side by side (Flutter).',
      'Expense details lead with who paid and how it was split, with Edit and Delete up front and the rest under More; Filter spend has icon chips, payer avatars and Any / This trip / Today / Custom dates (Flutter).',
      'Hub tiles show live facts like "Food is 38%", Activity reads "Asha added Scuba", and Trip tools ends with a Trip Wrapped row (Flutter).',
    ],
  },
  {
    version: '3.106.0',
    date: '2026-11-25',
    changes: [
      'Add expense opens a Split page from the split chip: Equal, Shares, Exact or %, one row per person, and a "left to assign" bar until the amounts add up (Flutter).',
      'Quick add reads like a message ("lunch 2400"), previews the expense, and can jump to Change split or Scan bill (Flutter).',
      'Settle up lists every payment that clears the trip, with Remind and Mark paid; Pay by UPI leads with PhonePe, GPay and Paytm when a UPI id is saved (Flutter).',
    ],
  },
  {
    version: '3.105.0',
    date: '2026-11-25',
    changes: [
      'All balances filters by Owed to you or You owe, Alerts has a Mark all read button, and Me shows your trip count with an Edit button (Flutter).',
      'Expenses waiting to sync show a Queued tag, the undo toast is dark navy, and a link to a missing trip shows a clear page with Back to my trips and Join with a code (Flutter).',
      'Expense details show what you owe or lent, Quick add names the trip on its button, sync conflicts name the expense, and the Filters and UPI sheets are cleaner (Flutter).',
    ],
  },
  {
    version: '3.104.0',
    date: '2026-11-25',
    changes: [
      'People shows what each person paid and their net, with a Members and Groups switch and clear Add a person and Invite rows (Flutter).',
      'Insights opens with a category donut and a daily tip; Activity rows lead with what happened; Categories show expense counts with your own ones listed apart; the checklist has a simple progress bar; the recycle bin has a Restore button on each row (Flutter).',
      'Fixed: the Set Budget button on Insights showed unreadable text (Flutter).',
    ],
  },
  {
    version: '3.103.0',
    date: '2026-11-25',
    changes: [
      'Add expense opens on the amount: a big number pad, "What for?", and quick chips for category, who paid, the split and a receipt. Save shows each person\'s share. "More details" opens the full form (Flutter).',
      'Itinerary redesign: pick a day from a date strip, see stops on a timeline with the next one highlighted, and tap a stop for directions, add bill, done, edit or delete. The day\'s bills fold into one Spent row (Flutter).',
      'Quick add on Trips home asks which trip when none is happening today, and the add screen shows which trip the expense goes to (Flutter).',
    ],
  },
  {
    version: '3.102.0',
    date: '2026-11-25',
    changes: [
      'Trip screens now follow the new look: a cleaner trip header with "Day N of M", a budget pace card and a short settle plan on Balances, day-grouped Spend with category chips and search, and a tinted Hub grid with a route card and Insights (Flutter).',
    ],
  },
  {
    version: '3.101.0',
    date: '2026-11-25',
    changes: [
      'New Trips home: a greeting, your balance across trips with Get and Pay, four quick actions, the trip happening now with its spend and progress, then upcoming and past trips. The swipe-card and grid views are gone (Flutter).',
    ],
  },
  {
    version: '3.100.0',
    date: '2026-11-25',
    changes: [
      'Meal reminders on Spend: during a trip, a small card asks "Added breakfast?" from 10 AM, lunch from 3 PM and dinner from 8 PM when nothing like it is logged yet. One tap adds it; "Not today" hides it (Flutter).',
    ],
  },
  {
    version: '3.99.1',
    date: '2026-11-24',
    changes: [
      'Fixed: dragging the trip sheet slowly by its handle could stop halfway instead of opening fully (Flutter).',
      'Fixed: small layout and accessibility issues: the empty-day itinerary row and Notes tab labels no longer overflow, the Spend chips and Set Budget button have full-size touch targets, and the bottom bar keeps readable labels while scrolling (Flutter).',
    ],
  },
  {
    version: '3.99.0',
    date: '2026-11-24',
    changes: [
      'Horizon All balances now lists who owes you and whom you owe, person by person, across all your trips (Flutter).',
      'Horizon trip header shows small avatars of the trip crew (Flutter).',
      'Horizon create trip: pick a cover colour for the new trip, kept on this phone (Flutter).',
    ],
  },
  {
    version: '3.98.0',
    date: '2026-11-24',
    changes: [
      'Horizon Settings: pick Light, Dark or System from three big tiles (Flutter).',
      'Horizon empty and error screens use a soft tinted icon tile on a plain background; the offline notice is a slim rounded banner (Flutter).',
    ],
  },
  {
    version: '3.97.0',
    date: '2026-11-24',
    changes: [
      'Horizon trip Balances: your position leads in big type on a night-navy card, with what you paid, your share and the trip total under it (Flutter).',
      'Horizon Spend rows now say what each expense means for you: "you owe", "you lent" or "not involved" (Flutter).',
    ],
  },
  {
    version: '3.96.0',
    date: '2026-11-24',
    changes: [
      'Horizon look for the Flutter app: a new blue and night-navy colour scheme with a sunset accent, in light, dark and pure black.',
      'New bottom bars with a raised Add button in the centre; the trip bar is now Balances, Spend, Add, Chat and Hub.',
      'Redesigned splash, onboarding, sign-in and Trips home: your balance across all trips up top, with New trip, Join code, Quick add and Settle one tap away.',
    ],
  },
  {
    version: '3.93.0',
    date: '2026-11-13',
    changes: [
      'Global Payment Rails: 1-tap debt settlement via Revolut, Venmo, Cash App, PayPal, and bank wire IBAN instructions alongside Indian UPI (Web & Flutter).',
      'Smart Currency Auto-Routing: Automatically prioritizes settlement rails matching trip base currency with prefilled transfer amounts and recipient tags.',
      'Visual Itinerary Modal Polish: Upgraded activity popups to solid high-contrast surfaces and added Itinerary view tabs to Notes & Plans on both Web and Flutter.',
    ],
  },
  {
    version: '3.92.0',
    date: '2026-11-13',
    changes: [
      'Day-by-Day Visual Itinerary Planner: Unified chronological timeline merging scheduled activities, transit passes, and daily expenses with Google Maps directions (Web & Flutter).',
      'Daily Budget Pacing Dial & Velocity Forecaster: Set planned trip budgets on-device with daily burn tracking, remaining allowances, and forecast variance (Web & Flutter).',
      'Enhanced Line-Item Bill Splitter: Live member share breakdowns with pro-rata tax/tip allocation, per-person item badges, and 1-tap "All" / "Clear" shortcuts (Web & Flutter).',
    ],
  },
  {
    version: '3.91.7',
    date: '2026-11-13',
    changes: [
      'Daily Budget Pacing Dial & Velocity Forecaster: Set planned trip budgets on-device with daily burn tracking, remaining allowances, and forecast variance (Web & Flutter).',
      'Enhanced Line-Item Bill Splitter: Live member share breakdowns with pro-rata tax/tip allocation, per-person item badges, and 1-tap "All" / "Clear" shortcuts (Web & Flutter).',
      'Flutter UX & Ledger Enhancements: S1-S5 upgrades across money formatting, empty states, visual polish, and search filters.',
    ],
  },
  {
    version: '3.91.1',
    date: '2026-11-04',
    changes: [
      'Settlement FAB direct workflow: Tapping "Record settlement" in the Floating Action Button menu directly launches the payment composer instead of navigating to shell branches (Flutter).',
      'Smart debt picker: Automatically opens the settlement sheet if one balance exists, or displays open balances if multiple debts exist (Flutter).',
      'Modular settlement sheet: Extracted and consolidated settlement sheet logic, eliminating redundant code (Flutter).',
    ],
  },

  {
    version: '3.91.0',
    date: '2026-11-03',
    changes: [
      'Speed Dial Bento Sheet: Tapping the action button presents a 4-action capsule (Quick Add, Detailed Expense, Scan Receipt, Settle Up) with haptics (Flutter).',
      'Fintech Rolling Odometer Metrics: Rolling number animations on spend summaries, balance cards, and total spend stats (Flutter & Web).',
      'Empty State Spend Accelerators: Interactive empty cards with quick starter action chips on zero-expense trips (Flutter & Web).',
    ],
  },
  {
    version: '3.90.0',
    date: '2026-11-03',
    changes: [
      'Desktop Side Inspector: clicking an expense on widescreen displays docks an inspector panel on the right without blocking modal backdrops (Web).',
      'Receipt Tools: High-contrast filter for faded thermal receipts and 2x zoom toggle on expense review (Web).',
      'Timeline Hotkey: Press "T" to toggle between Ledger List and Travel Timeline views in Desktop Command Center (Web).',
      'Settlement Vouchers: mint voucher cards with exchange indicators, confirmed status badges, and role amounts (Flutter).',
      'Calibrated Sticky Day Headers: single-day expansion stays pinned while multi-day expansion scrolls smoothly without stacking (Flutter).',
    ],
  },
  {
    version: '3.89.2',
    date: '2026-11-03',
    changes: [
      'Spend tab scrolling fix: unpinned day headers and flattened sliver groupings so settlements and all expenses remain fully visible when "Expand all days" is selected (Flutter).',
      'Resolved settlement header text overflow on narrow device viewports (Flutter).',
      'Increased bottom clearance spacer to 200px to guarantee comfortable clearance over the floating action button and bottom navigation bar (Flutter).',
    ],
  },
  {
    version: '3.89.1',
    date: '2026-11-03',
    changes: [
      'Settlements section on Spend tab: settled amounts, count pill, and dedicated day cards now appear when scrolling down (Flutter).',
      'Fixed a duplicate key collision when settlements and regular expenses occur on the same date (Flutter).',
      'Increased bottom scroll clearance so settlements and action buttons are not obscured by navigation bars (Flutter).',
    ],
  },
  {
    version: '3.89.0',
    date: '2026-11-02',
    changes: [
      'Visual Travel Timeline: day-by-day transit spine unifying itinerary, travel passes (flights, trains, hotels), daily expenses, and burn-rate warnings.',
      'Desktop Command Center: widescreen dashboard layout with keyboard hotkeys (/ to search, N to add bill, 1-5 for tabs, J/K navigation, Esc to close).',
      'Trip Hub Bento Grid & Tiered Haptics: Material 3 asymmetric cards, pastel tones, staggered entrance motion, and calibrated tactile feedback on the Trip tab (Flutter).',
      'Ambient Offline Outbox Drawer & Sync Line Polish: ambient pulse indicator for staged writes, connection status banner, outbox queue metrics, and one-tap batch retries (Flutter).',
    ],
  },
  {
    version: '3.87.0',
    date: '2026-11-02',
    changes: [
      'Select several expenses at once on the Spend tab: press and hold, then Delete, Personal or Category for all of them, with one Undo (Flutter).',
      'The selected tab now shows its name inside the notch bubble; new users see one intro instead of two (Flutter).',
      'Swipe away an Activity update with an Undo; tap a donut slice or badge to highlight a category, then see or clear it (Flutter).',
      'Match phone colours (Android 12+) in Settings; a Clear filters button when a search finds nothing (Flutter).',
      'On wide screens the trip tabs sit in a side rail; arrow keys move through Spend rows; Total Spent counts up (web).',
    ],
  },
  {
    version: '3.86.0',
    date: '2026-11-02',
    changes: [
      'New notch bottom bar on the Flutter app: a round bubble slides under the selected tab, with unread numbers and large touch targets.',
      'The trip sheet settles with a spring that follows your flick, and the bottom bar slides away while the keyboard is open (Flutter).',
      'Chat shows an unread number instead of a dot, on both the app and the web.',
      'Web tab changes use view-transition types, and low-memory devices get a solid bar instead of blur.',
    ],
  },
  {
    version: '3.85.2',
    date: '2026-11-02',
    changes: [
      'Fixed settlements being hidden behind Load More in the Spend list on web.',
      'The trip sheet now opens fully in one swipe on web instead of stopping at 80%.',
    ],
  },
  {
    version: '3.85.1',
    date: '2026-11-02',
    changes: [
      'Fixed the trip header (back, title, sync, bell) being hidden under the sheet on phones with a tall status bar.',
      'Fixed the trip sheet needing several swipes to open: it now opens in one swipe from any tab list, and swiping between tabs no longer moves it.',
    ],
  },
  {
    version: '3.85.0',
    date: '2026-11-02',
    changes: [
      'Trip navigation bar: the selected tab now has a soft pill behind its icon that slides between tabs, a filled icon, and a press-down feel. Re-tap the current tab to scroll it to the top.',
      'Activity shows how many unread updates it has, and jumping across tabs fades instead of sweeping through the ones in between.',
      'Fixed the trip sheet needing several swipes to open fully over the map.',
      'Fixed Chat opening at the oldest message; it now opens on the latest.',
      'Fixed settlements being hidden behind Load more in Spend.',
    ],
  },
  {
    version: '3.84.2',
    date: '2026-10-29',
    changes: [
      'Fixed Flutter CI widget visibility and drawer initial position by respecting default map collapsed state.',
      'Restored instant trip switching from the header title in compass navigation mode.',
      'Squeezable header preserves trip member and expense metadata across all device font scales without layout overflow.',
      'Synchronized multi-platform test fixtures and formatting for 100% green CI runs.',
    ],
  },
  {
    version: '3.84.1',
    date: '2026-10-29',
    changes: [
      'Fixed Flutter CI formatting and synchronized golden fixtures across Flutter and web pipelines.',
      'Unblocked automated Android APK releases on main builds.',
    ],
  },
  {
    version: '3.84.0',
    date: '2026-10-29',
    changes: [
      'Flutter app brings Web-parity destination photo & OpenStreetMap route hero across all tabs.',
      'Squeezable sticky header and effortless single-swipe content sheet drawer with intelligent fling snapping.',
      'Guaranteed non-blank destination travel photography with travel noise word stripping and Wikivoyage support.',
    ],
  },
  {
    version: '3.83.0',
    date: '2026-10-28',
    changes: [
      'Activity feed supports multi-select clearing and direct navigation to expenses and refunds.',
      'Chat timeline includes refund transactions with streamlined styling.',
    ],
  },
  {
    version: '3.82.10',
    date: '2026-10-28',
    changes: [
      'Added an expense exclude-from-totals toggle, and transformed Hub into an icon tile grid.',
      'Refined navigation with a floating action button on Balances and Spend, edge-to-edge Activity feed, and destination blurred ambient background in Hub.',
    ],
  },
  {
    version: '3.82.4',
    date: '2026-10-28',
    changes: ['Fixed Google sign-in on the Android dev test build.'],
  },
  {
    version: '3.82.3',
    date: '2026-10-28',
    changes: [
      'Insights in the Hub got new charts: daily bars, a running total, ranked categories, paid vs share per person and your biggest expenses.',
      'The back of the settlement pass now shows how much of the trip is settled and your recent payments.',
    ],
  },
  {
    version: '3.82.2',
    date: '2026-10-28',
    changes: ['Refunds now read as a Refund with a minus amount in Spend, and day totals subtract them.'],
  },
  {
    version: '3.82.1',
    date: '2026-10-28',
    changes: ['Chat is back in the trip bar, and Plans (checklist, notes, passes) now opens from the Hub.'],
  },
  {
    version: '3.82.0',
    date: '2026-10-27',
    changes: [
      'Errors now say what happened in plain words, and sync reads the same everywhere: Saved, Syncing, Offline or Needs a look.',
      'A just-added expense shows an Added note with Undo and a soft highlight in the list, and the amount keypad can stay docked.',
      'Loading screens match the page shape, search finds places, payers and amounts, and half-filled forms ask before closing.',
      'Android predictive back, password autofill, and clearer screen reader labels for what you owe.',
    ],
  },
  {
    version: '3.78.0',
    date: '2026-10-23',
    changes: [
      'A failed sync now shows a red mark on the expense or message with a Retry button, and a Sync button sits in the home and trip headers.',
      'Half-typed expenses, notes and chat messages are kept if you close by accident, and are cleared when you sign out.',
      'Freeze, close and Settle all now apply at once with an Undo, and a quiet trip where you still owe shows a Settle up reminder.',
      'Smoother and clearer: aligned money columns, balances that count to their new value, fits large text, and respects Reduce motion.',
    ],
  },
  {
    version: '3.77.5',
    date: '2026-10-22',
    changes: [
      'Tap an Activity row to jump straight to that chat message or expense, and use See in Activity on an expense to see its history.',
    ],
  },
  {
    version: '3.77.4',
    date: '2026-10-22',
    changes: [
      'Trip Activity is now a full log: your own expenses, refunds, settlements, edits, recent deletions and chat messages all show up, not only what others did.',
    ],
  },
  {
    version: '3.77.3',
    date: '2026-10-23',
    changes: ['On the trips home, a closed or archived trip shows a greyed Add expense button that says why it is unavailable, instead of leaving a gap.'],
  },
  {
    version: '3.77.2',
    date: '2026-10-23',
    changes: ['Trip cards on the home stack are all the same size, and Add expense sits clear of the Join / New Trip slider (a closed trip no longer stretches its card over it).'],
  },
  {
    version: '3.77.1',
    date: '2026-10-23',
    changes: [
      'Per person view no longer tells you to pay someone while the pass says you are owed: when payments cross between two groups, Balances lists the one net payment.',
      'Clearer settlement pass: Spent / Settled / Pending on the front, and You owe / You are owed on the flip side with a note on how your group differs from you.',
    ],
  },
  {
    version: '3.77.0',
    date: '2026-10-23',
    changes: ['Record a refund on an expense: money returned to the payer is shared back across the original split, so balances and who pays whom drop by exactly that amount, and the expense shows its refund history.'],
  },
  {
    version: '3.76.1',
    date: '2026-10-23',
    changes: ['Balances no longer repeats You paid and Your share under the settlement pass; flip the pass to see them.'],
  },
  {
    version: '3.76.0',
    date: '2026-10-23',
    changes: [
      'Scan a receipt with your camera or a photo: the bill is read on your phone and fills the amount, date and title for you to confirm.',
      'Chat reactions: press and hold a message to react with 👍 ❤️ 😂 😮 🙏.',
      'Trip polls: ask the group a question from the chat box; everyone votes once and sees live results.',
      'Join an invite with just your name, no account needed.',
    ],
  },
  {
    version: '3.75.1',
    date: '2026-10-22',
    changes: ['The Trip tab has an All trips tile that takes you back to your trips home.'],
  },
  {
    version: '3.75.0',
    date: '2026-10-22',
    changes: [
      'Chat shows expenses and payments as small centered lines ("Ben paid Asha · UPI · ₹500"), with avatars and grouped messages.',
      'Notes are tidy preview cards: tap one to edit it. The Checklist folds finished items into a Done section.',
      'The settle sheet is simpler: who pays whom, one big amount you can edit, Mark settled, and extras under More options.',
      'Balances says "settled" once instead of repeating it in several cards.',
    ],
  },
  {
    version: '3.74.0',
    date: '2026-10-22',
    changes: [
      'Balances has a summary strip (Total spent, Per person, You paid, Your share) and a bar at the bottom, "You owe ₹X · Settle", that lists your payments to settle.',
      'The trip name now only switches trips, and Chat is no longer a separate Trip tile because it lives in Notes. Mute alerts moved to the Trip tab.',
      'Switching trips shows a "Switching to…" cover instead of flashing the home screen.',
      'Spend search also finds category, who paid and amount, and active filters show as chips you can remove.',
      'Activity rows offer Confirm received for payments and Reply for chat. People shows who owes or is owed, and Trip tiles show live facts.',
    ],
  },
  {
    version: '3.73.0',
    date: '2026-10-21',
    changes: [
      'Activity is a proper tab now: filter chips for All, Unread, Money, People and Chat, updates grouped by day, mark all read, and Delete all.',
      'The trip menu moved into the Trip tab: Edit trip, Route map, Live location, Invite, Trip settings and App settings. Chat is a tile there too.',
      'Switching trips from the trip name now opens the other trip completely: every tab and number is for the trip you picked, not a mix of both.',
      'Balances keeps the settlement pass and its flip, the yellow Close out card is gone, and Spend can fold and open all days again.',
    ],
  },
  {
    version: '3.72.0',
    date: '2026-10-21',
    changes: [
      'A trip with no expenses now opens on Get this trip rolling: share your invite link, copy it, or show the code and QR, then add your first expense. Balances and settlement appear once there is something to split.',
      'The trip bottom bar is now Spend, Balances, an orange + for Add expense, Chat and Trip. Trip opens People, Notes, Receipts, Insights, Invite, Live location, Tools and Trip settings.',
      'The Expenses tab starts with a Total spent card showing the total, per person and your biggest category, and each expense has a category colour ring.',
      'Balances always show who is up and who is down. Data and storage shows your total with a data and cache bar. On wide web windows, Expenses has a Settle up pane on the right.',
    ],
  },
  {
    version: '3.71.1',
    date: '2026-10-20',
    changes: [
      'The Add expense button under the top trip card is no longer hidden behind the Join / New Trip bar.',
      'Mistakes on the new-expense form now show right above the Save buttons, so you always see why a save did not happen. Save and add another on an empty form says: First add an expense.',
      'The Saved message after Save and add another no longer covers the button.',
    ],
  },
  {
    version: '3.71.0',
    date: '2026-10-20',
    changes: [
      'The Who pays whom section now starts with bars showing who is up and who is down, scaled so you can compare people at a glance.',
      'The Trips deck has an Add expense button under the top card, and the empty receipts screen has one too.',
      'The Insights back button and the UPI payment sheet close button now have screen-reader labels.',
    ],
  },
  {
    version: '3.70.0',
    date: '2026-10-20',
    changes: [
      'New expense form has Save and add another: it saves, clears the form and leaves you ready to type the next expense.',
      'The sync conflict sheet now shows exactly which fields differ (amount, date, title, category, payer, split) and the two Keep buttons look the same.',
    ],
  },
  {
    version: '3.69.3',
    date: '2026-10-20',
    changes: [
      'The back arrow inside a trip now retraces the tabs you visited before leaving the trip.',
      'Long destinations and trip names on passport cards are cut off with an ellipsis instead of colliding with the stamp.',
      'The Chat tab’s empty state matches the other tabs. Counters and confetti respect Reduce Motion.',
    ],
  },
  {
    version: '3.69.2',
    date: '2026-10-20',
    changes: [
      'If a screen fails, the app says your trips are still on this device and lets you try again. A failed sync names the change and offers Retry.',
      'Editing an expense that uses Shares keeps the weights. Closing a conflict no longer picks the other device’s version.',
    ],
  },
  {
    version: '3.69.1',
    date: '2026-10-20',
    changes: [
      'Scrolling down the Expenses tab to reach Settlements no longer triggers a pull-to-refresh. A refresh now needs a deliberate pull from the very top.',
    ],
  },
  {
    version: '3.69.0',
    date: '2026-10-19',
    changes: [
      'Behind the scenes: the Flutter app now lives on the main branch next to the web app. A push to main still deploys the website, and a green build of the Flutter app is published as an installable Android APK.',
    ],
  },
  {
    version: '3.68.5',
    date: '2026-10-19',
    changes: [
      'When a whole group has settled, the Members list no longer shows its members as owed or owing. This is fixed on the web and in the Flutter app.',
    ],
  },
  {
    version: '3.68.4',
    date: '2026-10-19',
    changes: [
      'When a whole group has settled, Per person now shows the trip as settled too, with no payments left to make for the people inside the group. This is fixed on the web and in the Flutter app.',
    ],
  },
  {
    version: '3.68.3',
    date: '2026-10-19',
    changes: [
      'After everyone has settled, the trip now shows as settled in both Fewest payments and Per person, and the amount outstanding is the same in both. This is fixed on the web and in the Flutter app.',
      'Behind the scenes (Flutter app): a clearer trip header line, the yellow close-out card disappears once the trip is settled, and a settlement paid to you has a Confirm received button in History.',
    ],
  },
  {
    version: '3.68.2',
    date: '2026-10-19',
    changes: [
      'Behind the scenes (Flutter app): Voice add expense uses the Google recognizer, understands spoken amounts like "five hundred" or "paanch sau", shows a listening panel and explains errors with Try again.',
      'Behind the scenes (Flutter app): Edit Trip takes one box per destination, with add and remove.',
    ],
  },
  {
    version: '3.68.1',
    date: '2026-10-19',
    changes: [
      'Settling with a group in two or more parts now works. The second payment used to fail with a permissions error when it was recorded under your groupmate. Fixed on the web and in the Flutter app.',
    ],
  },
  {
    version: '3.68.0',
    date: '2026-10-19',
    changes: [
      'Behind the scenes (Flutter app): a cleaner trip header (name, one line of dates, members and expenses), and Edit Trip Details is in the trip name menu and the top-bar menu.',
      'Behind the scenes (Flutter app): select and delete several passes at once, a filters page that matches the web, a pinned mini settlement pass on Summary, and the settlement pass flips to show You paid, Your share and the difference.',
      'Behind the scenes (Flutter app): a Voice button on Expenses that listens and fills in the expense for you to confirm.',
    ],
  },
  {
    version: '3.67.0',
    date: '2026-10-19',
    changes: [
      'Behind the scenes (Flutter app): Settings is one page of cards like the web, with Appearance and Haptics (All, Important, Off), Storage and Data, Archived Trips and Backups.',
      'Behind the scenes (Flutter app): long-press the trip name for Share, Mute, Edit Trip Details, Settings and Switch trip; the Summary gains attention chips, a close-out banner, Custom amount, Remind, How it works and an At a Glance grid.',
    ],
  },
  {
    version: '3.66.1',
    date: '2026-10-19',
    changes: [
      'Behind the scenes: the Flutter Notes and Checklist panes show one Add button (the floating one) instead of two, and each collapsed day on Expenses is a clear card with a large bold total and the number of expenses.',
    ],
  },
  {
    version: '3.66.0',
    date: '2026-10-19',
    changes: [
      'Behind the scenes: the Flutter app has cleaner Expenses rows and day headers, Notes cards you can pin or delete (with Undo) and a count on the tab, Members tiles with role and balance chips and a search box on bigger trips, and a menu to edit or delete travel passes. The Groups / People switch under Who paid now only changes that card, not Who pays whom.',
    ],
  },
  {
    version: '3.65.0',
    date: '2026-10-19',
    changes: [
      'Behind the scenes: the Flutter Balances tab replaces the To receive / To pay tiles with one You paid / Your share / Difference strip (tap it to see which expenses move your balance), and saving an expense offline now says it is saved on your phone and will sync later.',
    ],
  },
  {
    version: '3.63.0',
    date: '2026-10-18',
    changes: [
      'Behind the scenes: the Flutter app drops the banner and status row under the trip name and gathers Share, Route map and settings into one More menu (sync shows as a small icon only when needed), adds quick Add item / Add note / Add member buttons, folds Trip numbers away on the Summary until opened, shows a Jump to today chip, recent-amount chips on the expense form, friendlier empty Notes and checklist, skeleton loaders, a High contrast option, a Haptics setting and consistent bottom sheets. The Who paid list now says Their part instead of Share. No change to the web app.',
    ],
  },
  {
    version: '3.62.0',
    date: '2026-10-18',
    changes: [
      'Behind the scenes: the Flutter app can keep a personal expense out of the trip totals and settlement (a Just for me switch on the form, a Count in trip totals switch on an expense, swipe right on a row, and a Personal filter), switches trips from the trip name in the top bar instead of arrows on the status strip, offers UNDO after recording a payment, and lets you save expense filters as one-tap chips. No change to the web app.',
    ],
  },
  {
    version: '3.61.0',
    date: '2026-10-18',
    changes: [
      'Behind the scenes: the Flutter app has a tidier Trip numbers section (a headline strip and Categories / People / Days / Details tabs), a celebration when a trip is fully settled, a round-amount option when settling, app icon shortcuts (Add expense, Latest trip), an added/edited line on each expense, a pending-sync dot on trips, trip templates, a two-pane Summary on wide screens, a shareable invite picture, expense quick-filter chips, and bug reports and suggestions that are saved offline and sent when you are back online. Accessibility fixes: labelled trip arrows, larger tap targets, better contrast and no overflow at large text. No change to the web app.',
    ],
  },
  {
    version: '3.60.0',
    date: '2026-10-18',
    changes: [
      'Behind the scenes: the Flutter app shows trips as destination-photo tiles (with a Grid / List switch and pinned trips), a cover photo band and saved/syncing line inside a trip, arrows to jump between trips, a Today card and a wrap-up prompt on the Summary, a Plan and suggestions card, a spend-by-person ring, a receipt gallery, search that also finds expenses and notes, a Confirm button on notifications, smart expense defaults and an amount keypad, odometer-style rolling numbers on the hero amount, photos kept on the device, an Updated caption with pull to refresh, a first-run tour with a sample trip, sound feedback, a Reduce motion setting, Collapse Trip numbers, and a back gesture that returns to the page you came from. No change to the web app.',
    ],
  },
  {
    version: '3.59.0',
    date: '2026-10-18',
    changes: [
      'Behind the scenes: the Flutter app has a compact Trips list (cover thumbnails, a status pill and your money on every row, a hero card for the trip happening now, pinned Happening now / Upcoming / Past headers and a summary line across all trips), a Plan and suggestions card at the top of Trip numbers with budget pace and tips, one Groups / People switch that drives both Who pays whom and Who paid, and the back gesture now returns to the page you came from instead of the Trips home. No change to the web app.',
    ],
  },
  {
    version: '3.58.0',
    date: '2026-10-17',
    changes: [
      'Behind the scenes: the Flutter app shows member avatars and your money position on each trip, groups trips under Happening now / Upcoming / Past, adds a trip header strip, an Add expense choice (Quick add or Full form), a "Pay Ben" next-action banner on Summary, a Notes quick-capture box, one-time tips, and a Group view / Person view switch for settlement that every member can use. No change to the web app.',
    ],
  },
  {
    version: '3.57.0',
    date: '2026-10-17',
    changes: [
      'Behind the scenes: the Flutter app has a WhatsApp-style Settings list with search, a cleaner Summary and Settlement Pass (your payments first, Settle all, share a summary picture, day-by-day spend, a device-only trip budget), group spend by Paid and Share, editable groups with a 2-member minimum, a title-and-note popup for new notes, a clearer checklist progress card with category bars, and a quicker offline start. No change to the web app.',
    ],
  },
  {
    version: '3.56.0',
    date: '2026-10-10',
    changes: [
      'Behind the scenes: the Flutter app has a boarding-gate sign-in screen, a redesigned "Departures" card stack with an airport runway slider for New Trip and Join, and a Create Trip form that starts with the destination and suggests the trip name. Superadmin sessions are never restored automatically. No change to the web app.',
    ],
  },
  {
    version: '3.55.0',
    date: '2026-10-09',
    changes: [
      'Behind the scenes: the Flutter app has a native Superadmin portal (overview, bug ledger, users, trips, flags, analytics, audit, controls and tools) and a card-stack view for the Trips home screen with destination photos. No change to the web app.',
    ],
  },
  {
    version: '3.54.0',
    date: '2026-10-09',
    changes: [
      'Behind the scenes: the Flutter app has a boarding-pass look for Summary, Expenses and Passes, and the Fewest / Per person switch now updates right away instead of snapping back. No change to the web app.',
    ],
  },
  {
    version: '3.53.0',
    date: '2026-10-09',
    changes: [
      'Trip Members: Adding a person now requires a mandatory Gmail ID (@gmail.com) with smart auto-completion, real-time Google account preview, and automatic member claiming across Flutter and Web.',
    ],
  },
  {
    version: '3.52.0',
    date: '2026-10-09',
    changes: [
      'Behind the scenes: Flutter app features Summary-first tabs, boarding pass summary hero, live Notes checklist with live editing, and realtime trip chat sync.',
    ],
  },
  {
    version: '3.51.0',
    date: '2026-10-09',
    changes: [
      'Behind the scenes: the Flutter app has a new Bento look with pastel tiles, new fonts and a floating bottom bar, in light, dark and black themes. No change to the web app.',
    ],
  },
  {
    version: '3.50.1',
    date: '2026-10-09',
    changes: [
      'Behind the scenes: Flutter Superadmin login now opens a Superadmin screen whose Ops Deck button signs you straight into the web portal, and web links open correctly on Android. No change to the web app.',
    ],
  },
  {
    version: '3.50.0',
    date: '2026-10-09',
    changes: [
      'Behind the scenes: Flutter app now uses the web app colours (teal and orange), passes show as cards, and Superadmin login opens a Superadmin screen. No change to the web app.',
    ],
  },
  {
    version: '3.49.0',
    date: '2026-10-09',
    changes: [
      'Behind the scenes: Flutter Notes tab no longer overflows on trips with many passes, and passes can be sorted by time, flight leg, or traveler name. No change to the web app.',
    ],
  },
  {
    version: '3.48.2',
    date: '2026-10-08',
    changes: [
      'Behind the scenes: Flutter app now shows trips right after sign-in, suggests destinations while typing, and the Horizon navigation and Spend Insights are on by default. No change to the web app.',
    ],
  },
  {
    version: '3.48.1',
    date: '2026-10-08',
    changes: [
      'Behind the scenes: fixed the Flutter CI fixtures-drift check. No change to the web app.',
    ],
  },
  {
    version: '3.48.0',
    date: '2026-10-08',
    changes: [
      'Behind the scenes: Flutter Horizon redesign across all screens, desktop layouts, Balances and Spend Insights behind new flags. No change to the web app.',
    ],
  },
  {
    version: '3.47.0',
    date: '2026-10-08',
    changes: [
      'Behind the scenes: Flutter migration Horizon redesign, Web platform compilation with Wasm SQLite, and Google-only + Superadmin authentication gate. No change to the web app.',
    ],
  },
  {
    version: '3.46.1',
    date: '2026-10-07',
    changes: [
      'Behind the scenes: fixed the Flutter Android build (core library desugaring for local notifications). No change to the web app.',
    ],
  },
  {
    version: '3.46.0',
    date: '2026-10-07',
    changes: [
      'Behind the scenes: Flutter migration Phases 10-12 (notifications, settings, push and reminders, feedback, version gate, accessibility fixes, release hardening, cutover and rollout plans). No change to the web app.',
    ],
  },
  {
    version: '3.45.0',
    date: '2026-10-06',
    changes: [
      'Behind the scenes: Flutter migration Phase 9 (maps, live location, receipts OCR, weather, Trip Wrapped, squad badges, traveler passport, ICS calendar export, Next Up capsule & gate scanner). No change to the web app.',
    ],
  },
  {
    version: '3.44.3',
    date: '2026-10-06',
    changes: [
      'Behind the scenes: groundwork for Flutter migration Phase 8 (members, notes, chat, boarding passes). No change to the web app.',
    ],
  },
  {
    version: '3.44.2',
    date: '2026-10-06',
    changes: [
      'Behind the scenes: groundwork for Flutter migration Phase 7 slices E-G (ledger loop, UPI, share card, close-out). No change to the web app.',
    ],
  },
  {
    version: '3.44.1',
    date: '2026-10-06',
    changes: [
      'Behind the scenes: groundwork for the upcoming native mobile app (expense form and balances screens). No change to the web app.',
    ],
  },
  {
    version: '3.43.11',
    date: '2026-10-05',
    changes: [
      'The Amount box in Add Expense now sits immediately below its label for faster entry, with currency suggestions underneath.',
      'Split presets, quick amount additions, stepper dots, and currency toggles now have enlarged 44px tap targets for easier mobile tapping.',
      'Restored draft notices are calmer, and the bottom save bar has subtle elevation above scrolling form content.',
    ],
  },
  {
    version: '3.43.10',
    date: '2026-10-02',
    changes: [
      'The Members list and live packing updates from the previous release now reach the site. That build had stopped on a type error.',
    ],
  },
  {
    version: '3.43.9',
    date: '2026-10-02',
    changes: [
      'Packing, notes, and passes now show up for everyone immediately, the same way a Talk message does.',
      'The Members tab is a simple list: one role per person, the balance on the right, and groups in the same quiet style.',
    ],
  },
  {
    version: '3.43.8',
    date: '2026-10-02',
    changes: [
      'Packing lists, notes, and passes now stay in sync for everyone on the trip. An add, edit, or delete by one member shows up for the others without a reload.',
      'Expenses, members, and the summary refresh the same way while the trip is open.',
    ],
  },
  {
    version: '3.43.7',
    date: '2026-10-02',
    changes: [
      'Small labels and captions across the app are now at least 11px, so they are easier to read.',
      'Small icon buttons are easier to tap, and screen readers now announce more pop-ups as dialogs.',
      'Marking a payment as settled now shows a clear card with who pays whom and how much.',
      'New: the Summary pass shows a one-time hint that it flips to your own balance.',
    ],
  },
  {
    version: '3.43.6',
    date: '2026-10-02',
    changes: [
      'Summary now labels your own balance and the group total separately, so the two numbers are no longer confused.',
      'If you are in a couple or group, the flipped pass shows how your balance splits inside and outside the group.',
      'The bottom bar is more solid, so cards no longer show through it, and the top chips are easier to tap.',
      'The "You\u2019re owed" chip says "see who" instead of promising a reminder it did not send.',
    ],
  },
  {
    version: '3.43.5',
    date: '2026-10-02',
    changes: [
      'The Summary pass is shorter. The flipped side fits its join code, last-updated time, and travelers on one row.',
      'With the new pass back on, the duplicate settled-up bar under Who owes who is gone. The pass shows it once.',
    ],
  },
  {
    version: '3.43.4',
    date: '2026-10-02',
    changes: [
      'The flipped Summary pass no longer cuts off its bottom row. The join code, last-updated time, and traveler avatars are fully visible, and the layout is tidier.',
    ],
  },
  {
    version: '3.43.3',
    date: '2026-10-02',
    changes: [
      'The flipped Summary pass now leads with one clear number: what you owe or are owed. Tap it to jump straight to Who owes who.',
      'A settled-travelers progress bar, a one-tap join-code copy, and the trip’s travelers replace the old weather, route map, and status pill on the back of the pass.',
    ],
  },
  {
    version: '3.43.2',
    date: '2026-10-01',
    changes: [
      'On trip tiles, Upcoming, Past, or Active and the Spent amount stay on the photo while the cover changes.',
    ],
  },
  {
    version: '3.43.1',
    date: '2026-10-01',
    changes: [
      'A trip with several destinations rotates its cover on the home stack and the list, one photo per place, dissolving into the next about every 5–6 seconds.',
      'A trip with one destination stays on a single photo. The photo inside an open trip does not rotate.',
    ],
  },
  {
    version: '3.43.0',
    date: '2026-09-30',
    changes: [
      'Superadmin Ops Deck redesigned with Liquid Velvet OLED glassmorphic theme, warm ambient lighting, and high-density floating telemetry cards.',
      'Dynamic Fleet Financial Velocity waveform engine with Catmull-Rom cubic spline transitions and interactive time-interval filters (7D, 30D, 90D, YTD).',
      'Persistent floating glass dock across all Superadmin pages with live incident badges and quick telemetry sync.',
      'Adaptive navigation architecture: widescreen desktop rail transitions to a thumb-zone floating glass dock on mobile screens.',
      'Sleek single-row mobile glass header with live status dot, 1-tap telemetry sync, and an avatar profile drawer reclaiming 130px of vertical workspace.',
    ],
  },
  {
    version: '3.42.1',
    date: '2026-09-28',
    changes: [
      'The flipped Summary pass shows what your group still settles outside the couple, and what is still inside it, and those two figures add up to your own position.',
      'On a trip with no groups, the pass back shows what you receive or owe next to the cash you laid out and your share.',
      'Weather sits under the destination, and also under the departure when the trip has more than one stop. Refresh reloads both and keeps the pass flipped.',
    ],
  },
  {
    version: '3.42.0',
    date: '2026-09-28',
    changes: [
      'The flipped boarding pass in the Summary tab has a new flight vector banner showing your full route without truncation.',
      'Group and couple node balances are now cleanly separated from solo out-of-pocket fronted expenses on the pass flip side.',
      'The boarding pass login screen gate-code input has a balanced pill layout.',
    ],
  },
  {
    version: '3.41.0',
    date: '2026-09-27',
    changes: [
      'Dialogs, sheets and drawers now slide or fade away when closed instead of vanishing.',
      'Pull down on the split explainer, @tripbot confirm and UPI pay sheets to close them.',
      'Opening a trip grows its card into the trip header, and tabs slide in the direction you move.',
      'Buttons give a small press response, and settings switches have a springier knob.',
      'Shared trip and live-location links have a new boarding-pass look that follows dark mode.',
      'Small labels across the app are easier to read.',
      'Past and Archived trip filters now show their trip count, like All and Active.',
      'The add-expense screen is shorter: category, date, place and receipt sit under More details.',
      'A new trip shows a two-step start card, and Summary charts fold into a Spending breakdown row.',
      'Settling the last balance stamps the trip with a little celebration.',
      'Pull to sync flies a small plane, deleted expenses fold away, and you get a note when you are back online.',
      'Cleaner icons replace emoji across the trip header, ledger, expense form and currency tools.',
      'Small buttons are easier to tap, and dialogs show a placeholder instead of a blank pause while loading.',
      'Amounts look the same everywhere, with thousands separators and no .00 on yen or won.',
      'New trips start with "Where to?" and suggest a name and currency from it.',
      'Trips open faster: the destination photo shows first and the map fades in after.',
      'Haptics are calmer, iPhones get haptic feedback, and Settings has an All / Important / Off choice.',
      'Remind anyone who owes money straight from the Members tab.',
      'The notifications inbox folds bursts together and has a Money filter.',
      'Deleting a trip or member you can undo needs one tap instead of two.',
      'Leaving a trip and reloading keeps you on Journeys, and Summary no longer flashes ₹0.00 while loading.',
      'Destination suggestions while you type, and a one-tap "Did you mean…?" fix for misspelled places.',
      'Trip cards on Journeys show the right Spent total again (it doubled for trips you had opened).',
      'Ops Deck buttons are cleaner and consistent, and Refresh keeps its label while it spins.',
    ],
  },
  {
    version: '3.40.3',
    date: '2026-09-26',
    changes: [
      'The trip stack photo is the destination you entered when you created the trip.',
      'Light list view uses a soft tinted page, and the Journeys title stays readable.',
    ],
  },
  {
    version: '3.40.2',
    date: '2026-09-26',
    changes: [
      'Trip stack cards stay round and no longer warp when you swipe slowly.',
      'The page behind the stack is a blurred copy of the front trip photo.',
      'List view tiles keep a lightly frosted status bar on each trip photo.',
    ],
  },
  {
    version: '3.40.1',
    date: '2026-09-26',
    changes: [
      'Left and right swipe between trip tabs works again.',
      'Summary shows one settlement explanation.',
      'Settings opens as a shorter list: profile, this trip, notifications, appearance, data, help, and account.',
    ],
  },
  {
    version: '3.40.0',
    date: '2026-09-25',
    changes: [
      'Boarding Pass login screen (behind a Superadmin flag, off by default): the traveler login/home screen can now be switched to a ticket-styled design — perforated seam, gate-code quick-join, rotating destination-photo backdrop, barcode-style staff link.',
      'Landing Page Cover Gallery (Superadmin → Ops Deck) now supports selecting multiple destination photos, which the Boarding Pass screen rotates through automatically.',
    ],
  },
  {
    version: '3.39.2',
    date: '2026-09-25',
    changes: [
      'Card Edge Bleed Fix: Eliminated horizontal card clipping on narrow screens; rounded squircle borders and specular highlights are now fully visible.',
      'Multi-City Route Display: Replaced crowded top capsules with a dedicated frosted route chip on the card body (e.g. Manali ➔ Shimla ➔ Chandigarh).',
      'Refined Card Spacing: Anchored cards directly beneath the filter capsule and tightened micro-gaps to the pagination dots and slider launcher.',
      'Permanent Archived Filter: Restored the Archived option in the status filter capsule across all trip views.',
      'Frosted Glass Slider Launcher: Interactive slider launcher with glass transparency, smooth drag glider, and tap zones.',
    ],
  },
  {
    version: '3.39.1',
    date: '2026-09-25',
    changes: [
      'Journeys card styling: Unified both stacked and grid trip cards into a luxury dark obsidian aesthetic across Light and Dark modes.',
      'Contrast & visibility fix: Eliminated the solid white footer patch in Light mode and restored crystal-clear contrast for spent totals and status indicators.',
    ],
  },
  {
    version: '3.39.0',
    date: '2026-09-25',
    changes: [
      'Journeys luxury grid cards overhaul: Reorganized with top date range, dedicated title row, realtime destination weather capsule, and uncollapsible temporal status indicators.',
      'Destination photography badges: Relocated destination city directly onto the cover photograph with frosted glass styling and automatic primary city parsing for multi-city routes.',
      'Dynamic photo contrast: Date and weather capsules dynamically switch between dark and light frosted modes based on sampled image sky luminance for crystal-clear readability.',
      'Refined card footer: Borderless spent display and protected status labels with zero text truncation.',
      'Long-press and right-click context menus: Access trip options with a smooth 450ms long-press on mobile touch or right-click on desktop.',
      'Translucent floating action dock and floating frosted glass Join Journey popup.',
    ],
  },
  {
    version: '3.38.0',
    date: '2026-09-24',
    changes: [
      'Journeys home screen overhaul: Unified 2-row header with profile avatar, centered serif title, right-aligned search, and rock-solid view and filter switcher positioning.',
      'Stack & list view image population: Every tile is guaranteed to display rich travel photography pulled directly from the destination and route stops, with curated procedural landscape fallbacks.',
      'Fixed Wikimedia thumbnail sizing standards to prevent broken images.',
    ],
  },
  {
    version: '3.37.2',
    date: '2026-09-24',
    changes: [
      'The home screen no longer shows the "You are owed / You owe" strip and extra Add button under the greeting. Add expense stays on each trip card.',
    ],
  },
  {
    version: '3.37.1',
    date: '2026-09-23',
    changes: [
      'On iPhone, the home trip card fits the height you can see, and stack swipes and the trip sheet stay smooth. Android is unchanged.',
    ],
  },
  {
    version: '3.37.0',
    date: '2026-09-22',
    changes: [
      'The invite screen now says what you get before you sign in, and the read-only trip share page has a button for starting your own trip. Guests still never see expenses or balances.',
      'Settings shows a Traveler Passport: trips, destinations, settled trips and days away, worked out on your device.',
      'Superadmin can arm growth telemetry (retention and sync health) and lifecycle reminder pushes. Both stay off until Ops Deck arms them.',
    ],
  },
  {
    version: '3.36.0',
    date: '2026-09-21',
    changes: [
      'Ops Deck Flags can apply a named mix: Recommended, On the road, Flyer, or Power money — or a saved custom mix — after a confirm. This is not all flags on.',
    ],
  },
  {
    version: '3.35.1',
    date: '2026-09-21',
    changes: [
      'Ops Deck Flags now asks before restoring the recommended app: Core and Trip on, Travel capable, Pro and Labs off — not every flag.',
    ],
  },
  {
    version: '3.35.0',
    date: '2026-09-21',
    changes: [
      'Ops Deck Flags are grouped as consumer packs (Core, Trip, Travel, Pro, Labs, Ops) instead of engineering phases, so first-open and settle-out stay light unless Superadmin arms more.',
      'Superadmin Command Center and Analytics Growth show whether groups finish the money loop and come back: first expense, second member, settle, next trip — not daily login streaks.',
      'Landing headline and empty-state copy can be changed from Tools without a deploy. After lock, an optional one-tap “use this next trip?” question stays off until Superadmin arms it.',
    ],
  },
  {
    version: '3.34.0',
    date: '2026-09-21',
    changes: [
      'Superadmin can turn on a lighter money loop: home you-owe strip with Add, clone last expense, remembered splits, WhatsApp settle cards, UPI on settle rows, trip closeout, and a view-only share link.',
      'Notes can be labeled Talk / Pack / Pass, Next-Up can wait until a boarding pass exists, and locking a trip can open Trip Wrapped.',
      'Settle rows can show Why? for the suggested amount. All of this stays off until Ops Deck arms the flags.',
    ],
  },
  {
    version: '3.33.0',
    date: '2026-09-21',
    changes: [
      'Trip chat keeps money as one card per bill: delete, restore, and settlement confirm update that card in place instead of adding extra bubbles.',
      'Consecutive expense cards stack into a single bills row you can expand, and Hide bills tucks money cards out of the thread.',
      'Optional unread dot on Notes (or Chat) when there are new trip messages you have not opened.',
    ],
  },
  {
    version: '3.32.7',
    date: '2026-09-20',
    changes: [
      'Superadmin Ops Deck and Bug Ledger open faster: first paint no longer waits on every expense, audit log, user, and bug diagnostic.',
      'Home trip stack swipes stay on the finger through the gesture, without a hitch from live blur or a forced layout at the end.',
    ],
  },
  {
    version: '3.32.6',
    date: '2026-09-20',
    changes: [
      'Swiping a trip toward the previous one now shows that trip rising behind the card, instead of briefly showing the wrong trip and then swapping.',
      'Removed the blank white flash when the previous trip slides in.',
    ],
  },
  {
    version: '3.32.5',
    date: '2026-09-20',
    changes: [
      'Smoother trip stack swipes: the trip you swipe away no longer flashes back for a moment before the next one appears.',
      'The next trip now slides in with its photo already loaded, removing the blank white flash on some swipes.',
    ],
  },
  {
    version: '3.32.4',
    date: '2026-09-20',
    changes: [
      'Home trip stack now swipes in a predictable alphabetical loop: swipe left for the next trip, right for the previous one, and it wraps around.',
      'Pagination dots on the home screen now follow the same order as the trip stack.',
      'New optional Sort toggle (A–Z or Date) under the trip stack.',
    ],
  },
  {
    version: '3.32.3',
    date: '2026-09-20',
    changes: [
      'WhatsApp-inspired traveler profile card in Settings with companion QR code sharing and an interactive multi-segment offline storage visualizer.',
      'Linear-grade Bugs Ledger overhaul featuring geometric priority indicators, live device telemetry capsules (platform, sync, offline, screenshot), and 1-tap quick status transitions.',
      'Modernized Superadmin operations deck with clean index numbering and a responsive horizontal mobile navigation ribbon with live badge counters.',
    ],
  },
  {
    version: '3.32.2',
    date: '2026-09-20',
    changes: [
      'Eliminated duplicate legal links on the login screen by consolidating Terms of Service and Privacy Policy to the authoritative pre-consent disclosure.',
      'Streamlined landing footer to a minimal, focused pairing of the 256-bit encryption trust seal and Superadmin switch.',
    ],
  },
  {
    version: '3.32.1',
    date: '2026-09-20',
    changes: [
      'De-cluttered unified login screen: replaced bulky vertical feature cards with an ultra-sleek horizontal capsule pill strip.',
      'Refined login card hierarchy with a subtle divider and clean join-by-code input layout.',
      'Stacked centered security trust seal and legal footer links with safe-area bottom inset padding for mobile navigation bars.',
    ],
  },
  {
    version: '3.32.0',
    date: '2026-09-20',
    changes: [
      'Enhanced voice expense recognition with multi-alternative parse scoring, fuzzy member name matching (e.g. Raul -> Rahul), and spoken number slang (2k, 1.5k, grand, lakh).',
      'Unified cross-platform speech engine bridging native on-device speech on iOS/Android with continuous listening and natural pause debouncing.',
      'Live Alerts notifications panel overhaul with actionable permission unblocking guides and real-time status detection.',
      'Comprehensive legal and privacy updates: clear encryption descriptions, account deletion IndexedDB vault purging, and OpenStreetMap map attribution.',
    ],
  },
  {
    version: '3.31.0',
    date: '2026-09-20',
    changes: [
      'Back now closes the Trip Closeout, Settlement Algorithm and offline-queue sheets first, instead of leaving the screen behind them.',
      'On Android, press back twice to exit the app, so a stray swipe no longer closes it.',
      'Missing trip dates and biometric setup errors show inline instead of as popup alerts.',
      'Web: a warning before you reload or close the tab with an unsaved new expense.',
      'New, off by default: back walks through the tabs you visited, trip and tab in the address bar, a 24-hour expense draft that survives closing the app, a readable offline queue with Retry and Discard, and undo for member delete, archive and settlements.',
    ],
  },
  {
    version: '3.30.5',
    date: '2026-09-20',
    changes: [
      'Silky-smooth trip card swipe: restored 1:1 fluid tracking, eliminated card freezing on swipe cycles, and smoothed out background card escalations.',
    ],
  },
  {
    version: '3.30.4',
    date: '2026-09-20',
    changes: [
      'The home “N Expeditions” count now picks dark or light text from the trip photo, so it stays readable on bright skies.',
      'iPhone trip-card swipe follows your finger more smoothly. Android’s 3D tilt is unchanged.',
    ],
  },
  {
    version: '3.30.3',
    date: '2026-09-19',
    changes: [
      'iPhone scrolling and swipes (trip stack, sheet, expense rows, tabs) feel closer to Android. Android glass look is unchanged.',
    ],
  },
  {
    version: '3.30.2',
    date: '2026-09-19',
    changes: [
      'Voice and quick-add expenses now default to whoever is signed in as the payer, not the trip creator. You can still name someone else, or pick from the list.',
    ],
  },
  {
    version: '3.30.1',
    date: '2026-09-19',
    changes: [
      "What's New now lives on the version screen: Settings → About → tap the version.",
    ],
  },
  {
    version: '3.30.0',
    date: '2026-09-19',
    changes: [
      'Data Saver: keeps the trip map hidden until you tap to load it, and skips celebration animations, to save mobile data and battery.',
      'Compact Ledger View: tighter expense rows so more fit on screen.',
      'Category Reorder: arrange your expense categories with up/down controls; the order syncs across devices.',
    ],
  },
  {
    version: '3.29.1',
    date: '2026-09-18',
    changes: [
      "Fixed split rounding: amounts now respect each currency's decimals (e.g. yen has none), and leftover cents are spread across people instead of one person absorbing them.",
    ],
  },
  {
    version: '3.29.0',
    date: '2026-09-17',
    changes: [
      'Multi-payer expenses: split who paid across several people.',
      'Sticky day headers and category color rings in the ledger.',
      'One-tap quick filter chips on the Expenses tab.',
    ],
  },
  {
    version: '3.28.0',
    date: '2026-09-16',
    changes: [
      'Two-sided settlement confirmation.',
      'Read-only trip share links and invites from your contacts.',
      'Weather-triggered itinerary nudges.',
    ],
  },
];
