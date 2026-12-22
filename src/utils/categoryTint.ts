/**
 * Calm Passport tile tint per category. Port of Flutter `categoryIconKeyFor` +
 * `categoryTileTint` (domain/logic/category_icons.dart). UI only: chart and
 * stripe colours stay in categoryColor.ts.
 */
export type CategoryTint = 'peach' | 'mint' | 'sky' | 'butter' | 'lilac';

/** Keyword rows; the first matching row wins, so specific words sit above broad ones. */
const ROWS: Array<[string[], CategoryTint | null]> = [
  [['food', 'dining', 'drink', 'restaurant', 'meal', 'cafe', 'coffee', 'snack', 'grocer'], 'peach'],
  [['stay', 'hotel', 'lodging', 'accommodation', 'hostel', 'airbnb'], 'sky'],
  [['flight', 'airfare', 'airline'], 'mint'],
  [['transport', 'taxi', 'uber', 'fuel', 'petrol', 'train', 'metro', 'parking', 'toll'], 'mint'],
  [['travel', 'trip', 'visa', 'tour'], 'mint'],
  [['shopping', 'shop', 'gift', 'souvenir', 'clothes'], 'butter'],
  [['activit', 'entertain', 'ticket', 'sight', 'adventure', 'museum', 'movie'], 'lilac'],
  [['health', 'medical', 'pharmacy', 'medicine', 'doctor'], 'mint'],
  [['fees', 'tax', 'bank', 'insurance'], 'butter'],
  [['misc', 'other', 'general'], null],
];

/** Tint for a known category name (or built-in id such as cat-food); null when nothing matches. */
export function categoryTint(id?: string, name?: string): CategoryTint | null {
  const raw = (name?.trim() ? name : id ?? '').toLowerCase();
  const key = raw.startsWith('cat-') ? raw.slice(4) : raw;
  if (!key) return null;
  const row = ROWS.find(([words]) => words.some((w) => key.includes(w)));
  return row ? row[1] : null;
}
