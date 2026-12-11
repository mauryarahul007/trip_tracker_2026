// Deterministic per-person color, the same idea Microsoft Teams uses for
// initials avatars: hash the name to a stable index into a fixed palette,
// so the same person always gets the same color everywhere in the app
// (list rows, member cards, the trip picker, the expense form) without
// storing anything — no photo needed, and it stays stable across sessions
// since it's derived purely from the name.
const AVATAR_PALETTE = [
  '#0E6B5E', // teal
  '#F26B2A', // runway
  '#11733F', // owed green
  '#B23A24', // owe
  '#1F5E4E', // mint
  '#6E5200', // butter
  '#8A3F1C', // peach
  '#285A80', // sky
  '#553A9E', // lilac
  '#3F4D48', // ink
];

export function avatarColorForName(name: string): string {
  const normalized = name.trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < normalized.length; i++) {
    hash = (hash << 5) - hash + normalized.charCodeAt(i);
    hash |= 0;
  }
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
}
