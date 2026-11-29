const KEY = 'tt_hub_pinned_v1';

type PinMap = Record<string, string[]>;

function readAll(): PinMap {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as PinMap;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function getHubPinnedIds(tripId: string): string[] {
  const list = readAll()[tripId];
  return Array.isArray(list) ? list.filter((id) => typeof id === 'string') : [];
}

export function setHubPinnedIds(tripId: string, ids: string[]): void {
  try {
    const all = readAll();
    all[tripId] = ids.slice(0, 6);
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // ignore quota / private mode
  }
}

export function toggleHubPinnedId(tripId: string, itemId: string): string[] {
  const cur = getHubPinnedIds(tripId);
  const next = cur.includes(itemId) ? cur.filter((id) => id !== itemId) : [...cur, itemId];
  setHubPinnedIds(tripId, next);
  return next;
}
