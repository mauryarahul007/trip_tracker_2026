import type { TravelPass } from '../types';
import { parseFlightDate } from './travelStatusService';

/** Compact Next-Up label for Hub widgets (same pass pool as NextUpTravelCapsule). */
export function getHubNextUpLabel(passes: TravelPass[] | undefined | null): string | null {
  if (!passes?.length) return null;
  const now = Date.now();
  let best: { label: string; diff: number } | null = null;

  for (const pass of passes) {
    if (!pass.startDateTime) continue;
    const parsed = parseFlightDate(pass.startDateTime);
    if (!parsed?.year || !parsed?.month || !parsed?.day) continue;
    const timePart = parsed.timeString || '00:00';
    const match = timePart.match(/(\d{1,2}):(\d{2})(?:\s*([AaPp][Mm]))?/);
    let h = 0;
    let m = 0;
    if (match) {
      h = parseInt(match[1], 10);
      m = parseInt(match[2], 10);
      if (match[3]?.toUpperCase() === 'PM' && h < 12) h += 12;
      if (match[3]?.toUpperCase() === 'AM' && h === 12) h = 0;
    }
    const event = new Date(parsed.year, parsed.month - 1, parsed.day, h, m).getTime();
    const diff = event - now;
    if (diff < -2 * 60 * 60 * 1000) continue; // stale
    if (diff > 72 * 60 * 60 * 1000) continue; // too far
    const title = pass.title || pass.provider || pass.referenceCode || 'Pass';
    const hours = Math.round(diff / (60 * 60 * 1000));
    const when =
      hours <= 0 ? 'now' : hours < 24 ? `in ${hours}h` : `in ${Math.round(hours / 24)}d`;
    const label = `${title} · ${when}`;
    if (!best || Math.abs(diff) < best.diff) best = { label, diff: Math.abs(diff) };
  }
  return best?.label ?? null;
}
