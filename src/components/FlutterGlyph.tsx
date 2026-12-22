import { CategoryIcon } from './CategoryIcon';

// Outlines of the Material icons the Flutter Home uses.
const PATHS = {
  trend: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  handshake: 'M3 8l4-3 5 2 5-2 4 3v7l-3 2-4 3-2-1-3-2-6-4zM12 7l-4 4 2 2 3-2 5 5',
  check: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12l3 3 5-6',
  funnel: 'M4 5h16l-6 7v6l-4 2v-8z',
  collapse: 'M7 4l5 5 5-5M7 20l5-5 5 5',
  expand: 'M7 9l5-5 5 5M7 15l5 5 5-5',
} as const;

export function FlutterGlyph({ name, size = 16 }: { name: keyof typeof PATHS; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

// Filled Material glyphs Flutter shows for the built-in categories.
const CATEGORY_PATHS: Record<string, string> = {
  'cat-food': 'M11 9H9V2H7v7H5V2H3v7c0 2.1 1.7 3.8 3.8 4v9h2.5v-9c2-.2 3.7-1.9 3.7-4V2h-2v7zm5-3v8h2.5v8H21V2c-2.8 0-5 2.2-5 4z',
  'cat-stay': 'M7 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm12-6h-8v7H3V5H1v15h2v-3h18v3h2v-9a4 4 0 0 0-4-4z',
  'cat-travel': 'M18.9 6c-.2-.6-.7-1-1.4-1h-11c-.7 0-1.2.4-1.4 1L3 12v8c0 .6.4 1 1 1h1c.6 0 1-.4 1-1v-1h12v1c0 .6.4 1 1 1h1c.6 0 1-.4 1-1v-8zM6.5 16a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm11 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zM5 11l1.5-4.5h11L19 11z',
  'cat-activities': 'M20 12a2 2 0 0 1 2-2V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v4a2 2 0 0 1 0 4v4a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-4a2 2 0 0 1-2-2zm-4.4 4.8L12 14.5l-3.6 2.3 1.1-4.1-3.3-2.7 4.2-.2L12 5.8l1.5 4 4.3.2-3.3 2.7z',
  'cat-shopping': 'M19 6h-2a5 5 0 0 0-10 0H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2zm-7-3a3 3 0 0 1 3 3H9a3 3 0 0 1 3-3zm0 10a5 5 0 0 1-5-5h2a3 3 0 0 0 6 0h2a5 5 0 0 1-5 5z',
};

export function FlutterCategoryIcon({ categoryId, fallbackEmoji, size = 19 }: { categoryId: string; fallbackEmoji: string; size?: number }) {
  const path = CATEGORY_PATHS[categoryId];
  if (!path) return <CategoryIcon categoryId={categoryId} fallbackEmoji={fallbackEmoji} size={size} />;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

// Line versions of the Material icons on the Flutter Itinerary, Checklist and Trip settings screens.
const MATERIAL = {
  restaurant: 'M7 3v7M4 3v4a3 3 0 0 0 6 0V3M7 10v11M17 3c-2 2-2 7 0 9v9',
  museum: 'M3 9l9-6 9 6zM5 11v7M10 11v7M14 11v7M19 11v7M3 21h18',
  car: 'M5 17v2M19 17v2M3 12l2-6h14l2 6v5H3zM6 14h1M17 14h1',
  hotel: 'M3 5v15M3 16h18v4M7 9a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM12 16V8h5a4 4 0 0 1 4 4v4',
  sparkle: 'M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z',
  flight: 'M10 3h4v6l8 5v2l-8-2v4l3 2v1l-5-1-5 1v-1l3-2v-4l-8 2v-2l8-5z',
  train: 'M6 4h12v12H6zM6 10h12M9 16l-3 5M15 16l3 5',
  bus: 'M5 4h14v13H5zM5 11h14M8 17v3M16 17v3',
  ticket: 'M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4zM12 9l1 2h2l-1.5 1.5.5 2-2-1-2 1 .5-2L9 11h2z',
  check: 'M5 12l5 5 9-10',
  add: 'M12 5v14M5 12h14',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1 1M18 18l1 1M19 5l-1 1M6 18l-1 1',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  directions: 'M12 3l9 9-9 9-9-9zM9 15v-4h6M13 8l3 3-3 3',
  edit: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  trash: 'M5 7h14M9 7V4h6v3M7 7l1 14h8l1-14',
  more: 'M12 5h.01M12 12h.01M12 19h.01',
  person: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c0-7 16-7 16 0',
  addCircle: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8v8M8 12h8',
  send: 'M12 19V5M6 11l6-6 6 6',
  note: 'M4 5h16v10l-4 4H4zM16 19v-4h4M8 9h8M8 13h5',
  wallet: 'M4 6h16v13H4zM20 10h-5v5h5M4 9h12',
  scales: 'M12 4v16M7 20h10M4 7h16M7 7l-3 6a3 2 0 0 0 6 0zM17 7l-3 6a3 2 0 0 0 6 0z',
  bell: 'M6 17v-6a6 6 0 0 1 12 0v6l2 1H4zM10 21h4',
  pin: 'M12 3a6 6 0 0 0-6 6c0 5 6 12 6 12s6-7 6-12a6 6 0 0 0-6-6zM12 7a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  tag: 'M3 3h8l10 10-8 8L3 11zM7.5 7.5h.01',
  snow: 'M12 2v20M3 7l18 10M21 7L3 17M9 4l3 2 3-2M9 20l3-2 3 2',
  archive: 'M4 4h16v4H4zM5 8v12h14V8M10 12h4',
  chevron: 'M9 5l7 7-7 7',
  back: 'M15 5l-7 7 7 7',
} as const;

export type MaterialIconName = keyof typeof MATERIAL;

export function MaterialIcon({ name, size = 20 }: { name: MaterialIconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === 'more' ? 3 : 2} strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <path d={MATERIAL[name]} />
    </svg>
  );
}
