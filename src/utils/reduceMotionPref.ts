const KEY = 'trip_tracker_reduce_motion';

/** Local Reduce motion preference (pairs with enableReduceMotion + OS prefers-reduced-motion). */
export function getReduceMotionPref(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function setReduceMotionPref(on: boolean): void {
  try {
    if (on) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch {
    /* ignore quota / private mode */
  }
  const root = document.documentElement;
  if (on) root.setAttribute('data-reduce-motion', 'on');
  else root.removeAttribute('data-reduce-motion');
}

export function applyReduceMotionAttr(): void {
  if (getReduceMotionPref()) document.documentElement.setAttribute('data-reduce-motion', 'on');
  else document.documentElement.removeAttribute('data-reduce-motion');
}
